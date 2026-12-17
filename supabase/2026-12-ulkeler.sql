-- Tek seferlik geçiş: ülke paketleri, ABD (docs/ULKELER.md). Supabase SQL Editor'da bir kez çalıştırın. Kalıcı tanım
-- supabase/schema.sql'dedir; işi bitince bu dosya silinir. Mevcut verilere dokunmaz.
--
-- Oyna turları (yarış) yeni oyun modu 'us' ile de açılır: türler 'normal' (eyalet adı), 'codes' (eyalet kısaltması) ve
-- 'capitals' (eyalet başkenti). Sorular sunucuda 50 eyaletten seçilir (duel_pool). Paket turu yalnızca
-- start_ranked_round ile açılır: soruları sunucuda seçilmemiş paket turu finish_round'da reddedilir. Günlük meydan okuma,
-- düello ve oda ABD'yi kabul etmez (kendi denetimleri değişmedi). Rozetler yalnızca Türkiye ve Dünya'dan sayılır.

begin;

-- Sonuç ve tur tablolarındaki oyun modu ve tür kısıtları: eski adı ne olursa olsun kaldırılıp yeni listeyle eklenir.
do $$
declare
  v_table text;
  v_constraint text;
begin
  foreach v_table in array array['game_results', 'game_rounds'] loop
    for v_constraint in
      select conname from pg_constraint
      where conrelid = ('do_harita_avcisi.' || v_table)::regclass and contype = 'c'
        and (pg_get_constraintdef(oid) like '%game_mode%' or pg_get_constraintdef(oid) like '%variant%')
    loop
      execute format('alter table do_harita_avcisi.%I drop constraint %I', v_table, v_constraint);
    end loop;
    execute format(
      'alter table do_harita_avcisi.%I add constraint %I check (game_mode in (''turkey'', ''world'', ''us''))',
      v_table, v_table || '_game_mode_check'
    );
    execute format(
      'alter table do_harita_avcisi.%I add constraint %I check (variant in (''normal'', ''hard'', ''flags'', ''plates'', ''capitals'', ''codes''))',
      v_table, v_table || '_variant_check'
    );
  end loop;
end;
$$;

create or replace function do_harita_avcisi.start_round(p_game_mode text, p_variant text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_round_id uuid;
begin
  if v_user_id is null then
    raise exception 'Tur başlatmak için giriş gerekir.';
  end if;

  -- Plaka ve isim Türkiye'de; isim (Normal / Zor), bayrak ve başkent dünyada sorulur. Ülke paketinde (ABD) isim, kod
  -- (eyalet kısaltması) ve merkez (eyalet başkenti); paket turu yalnızca start_ranked_round ile açılır (finish_round).
  if not (
    (p_game_mode = 'turkey' and p_variant in ('normal', 'plates'))
    or (p_game_mode = 'world' and p_variant in ('normal', 'hard', 'flags', 'capitals'))
    or (p_game_mode = 'us' and p_variant in ('normal', 'codes', 'capitals'))
  ) then
    raise exception 'Geçersiz tur: % / %', p_game_mode, p_variant;
  end if;

  -- Bitirilmeyen ya da çoktan kapanan eski turlar tabloda birikmesin. Oda turları kalır: oda sıralaması
  -- tur tur ayrıntıyı ve yarım bırakılan turları onlardan okur.
  delete from do_harita_avcisi.game_rounds
  where user_id = v_user_id and room_id is null and started_at < now() - interval '1 day';

  insert into do_harita_avcisi.game_rounds (user_id, game_mode, variant)
  values (v_user_id, p_game_mode, p_variant)
  returning id into v_round_id;

  return v_round_id;
end;
$$;

create or replace function do_harita_avcisi.finish_round(
  p_round_id uuid,
  p_duration_ms integer,
  p_answers jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_questions constant integer := 10;
  c_game_ms constant integer := 120000;
  c_transition_ms constant integer := 3000;
  -- Bir soruyu okuyup haritada tıklamak için insanın ihtiyaç duyduğu en kısa süre.
  c_min_answer_ms constant integer := 300;
  -- Ağ gecikmesi ve tarayıcı zamanlayıcılarının kayması için pay.
  c_grace_ms constant integer := 5000;
  -- Sekme arka plandayken zamanlayıcılar yavaşlar; turun kaydı bu kadar gecikebilir.
  c_late_ms constant integer := 20000;

  v_user_id uuid := auth.uid();
  v_round do_harita_avcisi.game_rounds;
  v_elapsed_ms integer;
  v_min_ms integer;
  v_duration_ms integer;
  v_id_pattern text;
  v_answered integer;
  v_score integer := 0;
  v_streak integer := 0;
  v_best_streak integer := 0;
  v_answer record;
  v_result_id bigint;
  v_display_name text;
  v_avatar_url text;
begin
  if v_user_id is null then
    raise exception 'Sonuç kaydetmek için giriş gerekir.';
  end if;

  select * into v_round
  from do_harita_avcisi.game_rounds
  where id = p_round_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'Tur bulunamadı.';
  end if;
  if v_round.finished_at is not null then
    raise exception 'Bu turun sonucu zaten kaydedildi.';
  end if;

  v_elapsed_ms := floor(extract(epoch from (now() - v_round.started_at)) * 1000);
  v_min_ms := case
    when v_round.daily_day is null and v_round.room_id is null then c_questions * c_min_answer_ms
    else (c_questions - 1) * c_transition_ms + c_questions * c_min_answer_ms
  end;

  if p_duration_ms is null or p_answers is null or jsonb_typeof(p_answers) <> 'array' then
    raise exception 'Geçersiz sonuç.';
  end if;

  v_answered := jsonb_array_length(p_answers);
  if v_answered > c_questions then
    raise exception 'Geçersiz sonuç.';
  end if;

  -- Türkiye'de 1-81 arası plaka, dünyada iki harfli ülke kodu, ABD'de küçük harfli eyalet kısaltması. Bir turda aynı yer
  -- iki kez sorulmaz.
  v_id_pattern := case v_round.game_mode when 'turkey' then '^([1-9]|[1-7][0-9]|8[01])$' else '^[a-z]{2}$' end;
  if exists (
    select 1
    from jsonb_array_elements(p_answers) as answer
    where jsonb_typeof(answer) <> 'object'
      or coalesce(answer ->> 'location', '') !~ v_id_pattern
      or coalesce(answer ->> 'selected', '') !~ v_id_pattern
  ) or (
    select count(distinct answer ->> 'location') from jsonb_array_elements(p_answers) as answer
  ) <> v_answered then
    raise exception 'Geçersiz sonuç.';
  end if;

  -- Ülke paketlerinin turları yeni yoldan (start_ranked_round) açılır; soruları sunucuda seçilmemiş paket turu kaydedilmez.
  if v_round.game_mode not in ('turkey', 'world') and v_round.questions is null then
    raise exception 'Geçersiz sonuç.';
  end if;

  -- Yarış turunun soruları sunucuda seçildiyse (start_ranked_round) cevaplar sırayla o sorulara verilmiş olmalı.
  if v_round.questions is not null and exists (
    select 1
    from jsonb_array_elements(p_answers) with ordinality as item(answer, position)
    where v_round.questions[item.position] is distinct from item.answer ->> 'location'
  ) then
    raise exception 'Geçersiz sonuç.';
  end if;

  -- Oda turunda sorular sunucudan gelir; cevaplar sırayla o turun sorularına verilmiş olmalı.
  if v_round.room_id is not null and exists (
    select 1
    from jsonb_array_elements(p_answers) with ordinality as item(answer, position)
    left join do_harita_avcisi.room_questions q
      on q.room_id = v_round.room_id and q.round_no = v_round.room_round and q.position = item.position - 1
    where q.location_id is distinct from item.answer ->> 'location'
  ) then
    raise exception 'Geçersiz sonuç.';
  end if;

  for v_answer in
    select (answer ->> 'location') = (answer ->> 'selected') as is_correct
    from jsonb_array_elements(p_answers) with ordinality as item(answer, position)
    order by position
  loop
    if v_answer.is_correct then
      v_score := v_score + 1;
      v_streak := v_streak + 1;
      v_best_streak := greatest(v_best_streak, v_streak);
    else
      v_streak := 0;
    end if;
  end loop;

  if v_elapsed_ms > c_game_ms + c_transition_ms + c_late_ms then
    raise exception 'Turun süresi çoktan doldu.';
  end if;

  if v_answered < c_questions then
    -- Sorular bitmeden kaydedilen tur ancak süre dolunca biter.
    if v_elapsed_ms < c_game_ms - c_grace_ms then
      raise exception 'Tur bitmeden sonuç kaydedilemez.';
    end if;
    v_duration_ms := c_game_ms;
  else
    if v_elapsed_ms < v_min_ms then
      raise exception 'Tur bu kadar kısa sürede bitirilemez.';
    end if;
    -- Tarayıcının ölçtüğü süre kullanılır, ama sunucunun ölçtüğünden belirgin biçimde kısa olamaz.
    -- Son cevaptan sonraki 3 saniyelik gösterim sunucu süresine dahildir, tarayıcınınkine değil.
    v_duration_ms := least(c_game_ms, greatest(p_duration_ms, v_elapsed_ms - c_transition_ms - c_grace_ms, v_min_ms));
  end if;

  -- Ad ve fotoğraf tarayıcıdan değil oturumdan alınır (lib/game.ts'teki playerFromUser ile aynı sıra).
  select
    coalesce(
      nullif(trim(raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(raw_user_meta_data ->> 'name'), ''),
      nullif(trim(raw_user_meta_data ->> 'display_name'), ''),
      nullif(trim(email), ''),
      'Oyuncu'
    ),
    coalesce(nullif(raw_user_meta_data ->> 'avatar_url', ''), nullif(raw_user_meta_data ->> 'picture', ''))
  into v_display_name, v_avatar_url
  from auth.users
  where id = v_user_id;

  update do_harita_avcisi.game_rounds set finished_at = now() where id = v_round.id;

  insert into do_harita_avcisi.game_results (user_id, display_name, avatar_url, game_mode, variant, score, duration_ms, best_streak, room_id, room_round, daily_day)
  values (v_user_id, coalesce(v_display_name, 'Oyuncu'), v_avatar_url, v_round.game_mode, v_round.variant, v_score, v_duration_ms, v_best_streak,
    v_round.room_id, v_round.room_round, v_round.daily_day)
  returning id into v_result_id;

  insert into do_harita_avcisi.round_answers (result_id, user_id, game_mode, variant, position, location_id, selected_id, is_correct)
  select
    v_result_id, v_user_id, v_round.game_mode, v_round.variant, (item.position - 1)::smallint,
    item.answer ->> 'location', item.answer ->> 'selected', (item.answer ->> 'location') = (item.answer ->> 'selected')
  from jsonb_array_elements(p_answers) with ordinality as item(answer, position);
end;
$$;

create or replace function do_harita_avcisi.my_weak_spots(p_game_mode text, p_variant text, p_limit integer default 10)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_limit integer := least(greatest(coalesce(p_limit, 10), 1), 50);
  v_spots jsonb;
begin
  if v_user_id is null then
    raise exception 'Zayıf yerler için giriş gerekir.';
  end if;
  if not (
    (p_game_mode = 'turkey' and p_variant in ('normal', 'plates'))
    or (p_game_mode = 'world' and p_variant in ('hard', 'flags', 'capitals'))
    or (p_game_mode = 'us' and p_variant in ('normal', 'codes', 'capitals'))
  ) then
    raise exception 'Geçersiz mod: % / %', p_game_mode, p_variant;
  end if;

  with mine as (
    select
      location_id,
      selected_id,
      is_correct,
      created_at,
      -- Son 30 gün tam, daha eskisi yarım ağırlık.
      case when created_at >= now() - interval '30 days' then 1.0 else 0.5 end as weight
    from do_harita_avcisi.round_answers
    where user_id = v_user_id and game_mode = p_game_mode and variant = p_variant
  ),
  totals as (
    select
      location_id,
      count(*)::integer as asked,
      count(*) filter (where not is_correct)::integer as wrong,
      sum(weight) as weighted_asked,
      sum(weight) filter (where not is_correct) as weighted_wrong,
      max(created_at) as last_at
    from mine
    group by location_id
    having count(*) filter (where not is_correct) > 0
  ),
  confusions as (
    select distinct on (location_id) location_id, selected_id
    from mine
    where not is_correct
    group by location_id, selected_id
    order by location_id, count(*) desc, selected_id
  ),
  scored as (
    select
      totals.*,
      confusions.selected_id as most_confused_with,
      -- Wilson alt sınırı (z = 1,96), ağırlıklı sayılarla.
      (
        (totals.weighted_wrong / totals.weighted_asked) + (1.96 * 1.96) / (2 * totals.weighted_asked)
        - 1.96 * sqrt(
          ((totals.weighted_wrong / totals.weighted_asked) * (1 - totals.weighted_wrong / totals.weighted_asked)) / totals.weighted_asked
          + (1.96 * 1.96) / (4 * totals.weighted_asked * totals.weighted_asked)
        )
      ) / (1 + (1.96 * 1.96) / totals.weighted_asked) as score
    from totals
    join confusions using (location_id)
  )
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'location_id', location_id,
      'asked', asked,
      'wrong', wrong,
      'most_confused_with', most_confused_with,
      'last_at', last_at
    ) order by score desc, wrong desc, location_id
  ), '[]'::jsonb)
  into v_spots
  from (select * from scored order by score desc, wrong desc, location_id limit v_limit) as top;

  return v_spots;
end;
$$;

-- duel_pool:başla (scripts/generate-duel-pools.mjs üretir; elle düzenlemeyin)
-- Düello sorularının seçildiği havuzlar. Türkiye'de 81 il (plaka), dünyada lib/world-countries.ts'teki
-- Normal havuzu (58 ülke) ya da tamamı (179 ülke); Bayrak düellosu tamamından, Başkent düellosu
-- lib/world-capitals.ts'te başkenti olan 174 ülkeden sorulur. Ülke paketi ABD'de (yalnızca yarış turu) her
-- türde lib/packs/us.ts'teki 50 eyaletin hepsi.
create or replace function do_harita_avcisi.duel_pool(p_game_mode text, p_variant text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case
    when p_game_mode = 'turkey' then array(select plate::text from generate_series(1, 81) as plate)
    when p_game_mode = 'us' then array[
      'al', 'ak', 'az', 'ar', 'ca', 'co', 'ct', 'de', 'fl', 'ga', 'hi', 'id', 'il', 'in', 'ia', 'ks',
      'ky', 'la', 'me', 'md', 'ma', 'mi', 'mn', 'ms', 'mo', 'mt', 'ne', 'nv', 'nh', 'nj', 'nm', 'ny',
      'nc', 'nd', 'oh', 'ok', 'or', 'pa', 'ri', 'sc', 'sd', 'tn', 'tx', 'ut', 'vt', 'va', 'wa', 'wv',
      'wi', 'wy'
    ]
    when p_variant = 'normal' then array[
      'de', 'us', 'ar', 'au', 'at', 'az', 'be', 'ae', 'gb', 'br', 'bg', 'cz', 'cn', 'dk', 'id', 'ma',
      'ph', 'fi', 'fr', 'za', 'kr', 'hr', 'in', 'nl', 'iq', 'ir', 'ie', 'es', 'se', 'ch', 'it', 'jp',
      'ca', 'kz', 'ke', 'co', 'cu', 'hu', 'mx', 'eg', 'ng', 'no', 'pk', 'pe', 'pl', 'pt', 'ro', 'ru',
      'sa', 'cl', 'th', 'tr', 'ua', 'uy', 've', 'vn', 'nz', 'gr'
    ]
    when p_variant = 'capitals' then array[
      'af', 'de', 'us', 'ao', 'ar', 'al', 'au', 'at', 'az', 'bs', 'bd', 'by', 'be', 'bz', 'bj', 'ae',
      'gb', 'bo', 'ba', 'bw', 'br', 'bn', 'bg', 'bf', 'bi', 'bt', 'cv', 'dz', 'dj', 'td', 'cz', 'cn',
      'dk', 'cd', 'do', 'dm', 'ec', 'gq', 'sv', 'id', 'er', 'am', 'ee', 'sz', 'et', 'ma', 'ci', 'ph',
      'fi', 'fr', 'ga', 'gm', 'gh', 'gn', 'gw', 'gt', 'gy', 'za', 'kr', 'ss', 'ge', 'ht', 'hr', 'in',
      'nl', 'hn', 'iq', 'ir', 'ie', 'es', 'se', 'ch', 'it', 'is', 'jm', 'jp', 'kh', 'cm', 'ca', 'me',
      'qa', 'kz', 'ke', 'cy', 'kg', 'co', 'km', 'cg', 'cr', 'kw', 'kp', 'mk', 'cu', 'la', 'ls', 'lv',
      'lr', 'ly', 'lt', 'lb', 'lu', 'hu', 'mg', 'mw', 'mv', 'my', 'ml', 'mt', 'mu', 'mx', 'eg', 'mn',
      'md', 'mr', 'mz', 'mm', 'na', 'np', 'ne', 'ng', 'ni', 'no', 'cf', 'uz', 'pk', 'pa', 'pg', 'py',
      'pe', 'pl', 'pt', 'ro', 'rw', 'ru', 'lc', 'vc', 'st', 'sn', 'sc', 'rs', 'sl', 'sg', 'sk', 'si',
      'sb', 'so', 'lk', 'sd', 'sr', 'sy', 'sa', 'cl', 'tj', 'tz', 'th', 'tw', 'tg', 'tt', 'tn', 'tr',
      'tm', 'ug', 'ua', 'om', 'uy', 'jo', 'vu', 've', 'vn', 'ye', 'nz', 'gr', 'zm', 'zw'
    ]
    else array[
      'af', 'de', 'us', 'ao', 'ar', 'al', 'au', 'at', 'az', 'bs', 'bd', 'by', 'be', 'bz', 'bj', 'ae',
      'gb', 'bo', 'ba', 'bw', 'br', 'bn', 'bg', 'bf', 'bi', 'bt', 'cv', 'dz', 'dj', 'td', 'cz', 'cn',
      'dk', 'cd', 'do', 'dm', 'ec', 'gq', 'sv', 'id', 'er', 'am', 'ee', 'sz', 'et', 'fk', 'ma', 'ci',
      'ph', 'fi', 'fr', 'ga', 'gm', 'gh', 'gn', 'gw', 'gl', 'gt', 'gy', 'za', 'kr', 'ss', 'ge', 'ht',
      'hr', 'in', 'nl', 'hn', 'iq', 'ir', 'ie', 'es', 'il', 'se', 'ch', 'it', 'is', 'jm', 'jp', 'kh',
      'cm', 'ca', 'me', 'qa', 'kz', 'ke', 'cy', 'kg', 'co', 'km', 'cg', 'cr', 'kw', 'kp', 'mk', 'cu',
      'la', 'ls', 'lv', 'lr', 'ly', 'lt', 'lb', 'lu', 'hu', 'mg', 'mw', 'mv', 'my', 'ml', 'mt', 'mu',
      'mx', 'eg', 'mn', 'md', 'mr', 'mz', 'mm', 'na', 'np', 'ne', 'ng', 'ni', 'no', 'cf', 'uz', 'pk',
      'pa', 'pg', 'py', 'pe', 'pl', 'pt', 'pr', 'ro', 'rw', 'ru', 'lc', 'vc', 'st', 'sn', 'sc', 'rs',
      'sl', 'sg', 'sk', 'si', 'sb', 'so', 'lk', 'sd', 'sr', 'sy', 'sa', 'cl', 'tj', 'tz', 'th', 'tw',
      'tg', 'tt', 'tn', 'tr', 'tm', 'ug', 'ua', 'om', 'uy', 'jo', 'vu', 've', 'vn', 'ye', 'nc', 'nz',
      'gr', 'zm', 'zw'
    ]
  end;
$$;
-- duel_pool:bitir

commit;
