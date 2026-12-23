-- Harita Avcısı'nın tüm tabloları, view'leri ve fonksiyonları kendi şemasında durur; aynı Supabase
-- projesindeki diğer uygulamalarla karışmaz. İstemci bu şemaya lib/supabase.ts'teki SUPABASE_SCHEMA ile
-- bağlanır; şemanın Dashboard'da Settings → API → Exposed schemas listesinde olması gerekir.
--
-- Supabase, public'te kurulan her nesneye anon ve authenticated için otomatik yetki verir; bu şemada
-- öyle bir varsayılan yoktur. Tarayıcının erişebildiği her şey aşağıda açıkça izin verilerek açılır.
create schema if not exists do_harita_avcisi;
grant usage on schema do_harita_avcisi to anon, authenticated, service_role;

create table if not exists do_harita_avcisi.game_results (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null default 'Oyuncu',
  avatar_url text,
  -- 'us', 'fr'…: ülke paketleri (lib/packs, docs/ULKELER.md); 'codes' paketlerin kodlar turu (ABD'de eyalet kısaltması).
  game_mode text not null default 'turkey' check (game_mode in ('turkey', 'world', 'us', 'fr', 'de', 'it', 'es', 'mx', 'jp', 'br')),
  variant text not null default 'normal' check (variant in ('normal', 'hard', 'flags', 'plates', 'capitals', 'codes')),
  score smallint not null check (score between 0 and 10),
  duration_ms integer not null check (duration_ms >= 0),
  best_streak smallint not null check (best_streak between 0 and 10),
  created_at timestamptz not null default now()
);

create index if not exists game_results_user_id_game_mode_variant_score_idx
on do_harita_avcisi.game_results (user_id, game_mode, variant, score desc, duration_ms asc, best_streak desc, created_at asc);

create index if not exists game_results_game_mode_variant_score_idx
on do_harita_avcisi.game_results (game_mode, variant, score desc, duration_ms asc, best_streak desc, created_at asc);

alter table do_harita_avcisi.game_results enable row level security;
revoke all on do_harita_avcisi.game_results from anon, authenticated;
grant select on do_harita_avcisi.game_results to anon, authenticated;

drop policy if exists "Anyone can read results" on do_harita_avcisi.game_results;

-- Sıralama giriş ekranından herkese açıktır; siteye ilk gelen de kimin önde olduğunu görebilir.
-- Tarayıcının yazma izni yoktur: sonuçlar yalnızca aşağıdaki finish_round fonksiyonuyla eklenir.
create policy "Anyone can read results"
on do_harita_avcisi.game_results
for select
to anon, authenticated
using (true);

-- Yarış turları. Tur başlarken açılır, sonuç kaydedilince kapanır; süreyi sunucu ölçer.
-- Tarayıcı bu tabloya doğrudan erişemez, yalnızca start_ranked_round (eski uygulamalarda start_round) ve
-- finish_round kullanılır.
create table if not exists do_harita_avcisi.game_rounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  game_mode text not null check (game_mode in ('turkey', 'world', 'us', 'fr', 'de', 'it', 'es', 'mx', 'jp', 'br')),
  variant text not null check (variant in ('normal', 'hard', 'flags', 'plates', 'capitals', 'codes')),
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists game_rounds_user_id_started_at_idx
on do_harita_avcisi.game_rounds (user_id, started_at);

-- Turun soruları, sırayla (start_ranked_round seçer, oda turunda room_questions'tan gelir). finish_round cevapları
-- bunlarla karşılaştırır; tarayıcı kendi sorularını seçip uydurulmuş bir sonuç gönderemez. Eski uygulamaların start_round
-- ile açtığı turlarda boştur.
alter table do_harita_avcisi.game_rounds add column if not exists questions text[];

-- Günlük meydan okuma turlarında meydan okumanın günü (Türkiye saatiyle); diğer turlarda boş. Sonuç da günü taşır:
-- günlük sıralama ve gün serisi bundan hesaplanır.
alter table do_harita_avcisi.game_rounds add column if not exists daily_day date;
alter table do_harita_avcisi.game_results add column if not exists daily_day date;

-- Her oyuncu her modun günlük meydan okumasını bir kez başlatabilir (bırakılan tur da hakkı kullanır).
create unique index if not exists game_rounds_daily_user_idx
on do_harita_avcisi.game_rounds (user_id, daily_day, game_mode, variant) where daily_day is not null;

create index if not exists game_results_daily_idx
on do_harita_avcisi.game_results (daily_day, game_mode, variant, score desc, duration_ms asc, best_streak desc) where daily_day is not null;

alter table do_harita_avcisi.game_rounds enable row level security;
revoke all on do_harita_avcisi.game_rounds from anon, authenticated;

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

  -- Plaka ve isim Türkiye'de; isim (Normal / Zor), bayrak ve başkent dünyada sorulur. Ülke paketinde isim, varsa kod
  -- (ABD/Brezilya eyalet kısaltması, Fransa département numarası, İtalya il kısaltması) ve varsa merkez (eyalet başkenti,
  -- préfecture); lib/packs'teki hasCodes / hasSeats ile aynı. Paket turu yalnızca start_ranked_round ya da odada açılır.
  if not (
    (p_game_mode = 'turkey' and p_variant in ('normal', 'plates'))
    or (p_game_mode = 'world' and p_variant in ('normal', 'hard', 'flags', 'capitals'))
    or (p_game_mode in ('us', 'fr', 'br') and p_variant in ('normal', 'codes', 'capitals'))
    or (p_game_mode = 'it' and p_variant in ('normal', 'codes'))
    or (p_game_mode in ('de', 'mx', 'jp') and p_variant in ('normal', 'capitals'))
    or (p_game_mode = 'es' and p_variant = 'normal')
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

-- Yarış turlarında verilen her cevap. "En çok yanlış yapılanlar" bu tablodan hesaplanır; antrenman
-- cevapları kaydedilmez. Sonuç silinirse cevapları da silinir.
-- location_id sorulan yer, selected_id oyuncunun tıkladığı yerdir: Türkiye'de başında sıfır olmadan
-- plaka ("6", "34"), dünyada küçük harfli ISO kodu ("tr").
create table if not exists do_harita_avcisi.round_answers (
  id bigint generated always as identity primary key,
  result_id bigint not null references do_harita_avcisi.game_results(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  game_mode text not null,
  variant text not null,
  position smallint not null check (position between 0 and 9),
  location_id text not null,
  selected_id text not null,
  is_correct boolean not null,
  created_at timestamptz not null default now()
);

create index if not exists round_answers_game_mode_variant_location_id_idx
on do_harita_avcisi.round_answers (game_mode, variant, location_id);

alter table do_harita_avcisi.round_answers enable row level security;
revoke all on do_harita_avcisi.round_answers from anon, authenticated;

/*
 * Yarış turunun sonucunu doğrulayıp kaydeder. Sabitler lib/game.ts ile aynıdır:
 * 10 soru, 120 saniye, her cevaptan sonra en çok 3 saniyelik gösterim.
 *
 * En kısa tur süresi turun türüne bağlıdır. Günlük meydan okuma ve oda turlarında her cevaptan sonra 3 saniyelik
 * gösterim beklenir (herkes aynı kuralla yarışır). Serbest turda (Oyna, Antrenman) doğru cevap kısa gösterilir ve
 * dokunarak geçilebilir; bu yüzden en kısa süreye gösterim eklenmez. Sunucu hangi uygulama sürümünün çağırdığını
 * bilmez; eski uygulamalar 3 saniye beklemeye devam eder ve daha yavaş bitirdikleri için kabul edilir.
 *
 * p_answers, cevaplanan soruların sırayla listesidir: [{"location": "34", "selected": "41"}, ...].
 * Puan ve en uzun seri tarayıcıdan alınmaz, bu listeden hesaplanır.
 *
 * Doğru cevap sorudan belli olduğu için (sorulan ülkenin kodu, tıklanacak alanın kodudur)
 * cevapların doğruluğunu sunucuda denetlemek hileyi engellemez. Asıl kontrol süredir:
 * sunucu turun ne zaman başladığını bilir, bu yüzden hiç oynanmamış bir tur ya da fiziksel
 * olarak imkânsız bir süre kaydedilemez.
 */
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

  -- Türkiye'de 1-81 arası plaka, dünyada iki harfli ülke kodu, ülke paketinde bölümün küçük harfli kimliği (ABD'de "ca",
  -- Fransa'da "2a", Japonya'da "13", Meksika'da "cmx"; aşağıda paketin bölümlerinden biri mi diye de bakılır). Bir turda
  -- aynı yer iki kez sorulmaz.
  v_id_pattern := case v_round.game_mode
    when 'turkey' then '^([1-9]|[1-7][0-9]|8[01])$'
    when 'world' then '^[a-z]{2}$'
    else '^[a-z0-9]{1,3}$'
  end;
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

  -- Ülke paketlerinin turları yeni yoldan (start_ranked_round, start_room_round) açılır; soruları sunucuda seçilmemiş paket
  -- turu kaydedilmez. Seçilen yer de paketin bölümlerinden biri olmalı.
  if v_round.game_mode not in ('turkey', 'world') and (
    v_round.questions is null
    or exists (
      select 1
      from jsonb_array_elements(p_answers) as answer
      where not ((answer ->> 'selected') = any (do_harita_avcisi.duel_pool(v_round.game_mode, v_round.variant)))
    )
  ) then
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

/*
 * Yarış turunu açar ve 10 sorusunu sunucuda seçer (düello ve odayla aynı havuzdan, duel_pool). Sorular turla
 * birlikte saklanır ve tarayıcıya sırayla döner; finish_round cevapları bunlarla karşılaştırır.
 * start_round eski uygulamalar için duruyor: onunla açılan turun sorusu saklanmaz, sonucu yalnızca süre ve biçim
 * kontrolüyle kaydedilir. Uygulamaların hepsi start_ranked_round'a geçince start_round kapatılmalı.
 */
create or replace function do_harita_avcisi.start_ranked_round(p_game_mode text, p_variant text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_round_id uuid := do_harita_avcisi.start_round(p_game_mode, p_variant);
  v_questions text[];
begin
  select array_agg(location_id) into v_questions
  from (
    select location_id
    from unnest(do_harita_avcisi.duel_pool(p_game_mode, p_variant)) as location_id
    order by random()
    limit 10
  ) as picked;

  update do_harita_avcisi.game_rounds set questions = v_questions where id = v_round_id;

  return jsonb_build_object('round_id', v_round_id, 'questions', to_jsonb(v_questions));
end;
$$;

revoke all on function do_harita_avcisi.start_round(text, text) from public, anon;
revoke all on function do_harita_avcisi.start_ranked_round(text, text) from public, anon;
revoke all on function do_harita_avcisi.finish_round(uuid, integer, jsonb) from public, anon;
grant execute on function do_harita_avcisi.start_round(text, text) to authenticated;
grant execute on function do_harita_avcisi.start_ranked_round(text, text) to authenticated;
grant execute on function do_harita_avcisi.finish_round(uuid, integer, jsonb) to authenticated;

-- Her sıralamada (game_mode + variant) her yerin kaç kez sorulduğu, kaç kez yanlış cevaplandığı ve
-- en çok hangi yerle karıştırıldığı. Yalnızca en az bir kez yanlış cevaplanan yerler listelenir.
-- round_answers tarayıcıya kapalı olduğu için bu view sahibinin yetkisiyle çalışır ve yalnızca
-- toplamları gösterir; kimin neyi cevapladığı görünmez.
drop view if exists do_harita_avcisi.location_stats;

create view do_harita_avcisi.location_stats
as
with totals as (
  select game_mode, variant, location_id,
    count(*) as asked,
    count(*) filter (where not is_correct) as wrong
  from do_harita_avcisi.round_answers
  group by game_mode, variant, location_id
),
confusions as (
  select distinct on (game_mode, variant, location_id)
    game_mode, variant, location_id, selected_id, count(*) as confused_count
  from do_harita_avcisi.round_answers
  where not is_correct
  group by game_mode, variant, location_id, selected_id
  order by game_mode, variant, location_id, count(*) desc, selected_id
)
select
  totals.game_mode,
  totals.variant,
  totals.location_id,
  totals.asked,
  totals.wrong,
  round(totals.wrong::numeric / totals.asked, 4) as wrong_rate,
  confusions.selected_id as most_confused_with,
  confusions.confused_count
from totals
join confusions using (game_mode, variant, location_id)
where totals.wrong > 0;

revoke all on do_harita_avcisi.location_stats from anon, authenticated;
grant select on do_harita_avcisi.location_stats to anon, authenticated;

drop view if exists do_harita_avcisi.leaderboard;

-- Her oyuncunun her modda en iyi sonucu. Uygulama artık genel sıralama göstermez (yalnızca günün meydan okumasının
-- sıralaması var); bu görünüm, sıralamayı henüz gösteren eski uygulama sürümleri ve profildeki en iyi sonuçlar için duruyor.
create view do_harita_avcisi.leaderboard
with (security_invoker = true)
as
select distinct on (user_id, game_mode, variant)
  user_id,
  display_name,
  avatar_url,
  game_mode,
  variant,
  score,
  duration_ms,
  best_streak
from do_harita_avcisi.game_results
order by user_id, game_mode, variant, score desc, duration_ms asc, best_streak desc, created_at asc;

revoke all on do_harita_avcisi.leaderboard from anon, authenticated;
grant select on do_harita_avcisi.leaderboard to anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Günlük meydan okuma: her gün (Türkiye saatiyle) Türkiye, Plaka, Dünya, Bayrak ve Başkent için ayrı birer meydan okuma.
-- Bir modun soruları o gün ilk başlatıldığında seçilir ve gün boyu herkes için aynıdır. Her oyuncu her modu günde bir
-- kez oynar; tur normal bir tur gibi kaydedilir (finish_round doğrular) ve günün sıralamasına girer. Bu sıralama uygulamadaki
-- tek herkese açık sıralamadır; günün meydan okumasında her cevaptan sonra herkes aynı 3 saniyeyi bekler (finish_round).

create table if not exists do_harita_avcisi.daily_challenges (
  day date not null,
  game_mode text not null,
  variant text not null,
  questions text[] not null,
  primary key (day, game_mode, variant)
);

alter table do_harita_avcisi.daily_challenges enable row level security;
revoke all on do_harita_avcisi.daily_challenges from anon, authenticated;

/* Türkiye saatiyle bugün; günlük meydan okuma gece yarısı değişir. */
create or replace function do_harita_avcisi.daily_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Europe/Istanbul')::date;
$$;

/* Bugünün meydan okuma turunu açar: soruları (gerekirse seçip) döndürür; aynı mod bugün başlatıldıysa reddeder. */
create or replace function do_harita_avcisi.start_daily_round(p_game_mode text, p_variant text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_day date := do_harita_avcisi.daily_today();
  v_questions text[];
  v_round_id uuid;
begin
  if v_user_id is null then
    raise exception 'Günlük meydan okuma için giriş gerekir.';
  end if;
  if not ((p_game_mode = 'turkey' and p_variant in ('normal', 'plates')) or (p_game_mode = 'world' and p_variant in ('hard', 'flags', 'capitals'))) then
    raise exception 'Geçersiz meydan okuma: % / %', p_game_mode, p_variant;
  end if;
  if exists (
    select 1 from do_harita_avcisi.game_rounds
    where user_id = v_user_id and daily_day = v_day and game_mode = p_game_mode and variant = p_variant
  ) then
    raise exception 'Bugünün meydan okumasını oynadın.';
  end if;

  insert into do_harita_avcisi.daily_challenges (day, game_mode, variant, questions)
  values (
    v_day, p_game_mode, p_variant,
    array(select location_id from unnest(do_harita_avcisi.duel_pool(p_game_mode, p_variant)) as location_id order by random() limit 10)
  )
  on conflict do nothing;

  select questions into v_questions
  from do_harita_avcisi.daily_challenges
  where day = v_day and game_mode = p_game_mode and variant = p_variant;

  insert into do_harita_avcisi.game_rounds (user_id, game_mode, variant, questions, daily_day)
  values (v_user_id, p_game_mode, p_variant, v_questions, v_day)
  returning id into v_round_id;

  return jsonb_build_object('round_id', v_round_id, 'questions', to_jsonb(v_questions), 'day', v_day);
end;
$$;

-- Bugünün günlük sıralaması: her oyuncunun her modda tek sonucu vardır. Gece yarısı kendiliğinden yeni güne geçer.
create or replace view do_harita_avcisi.daily_leaderboard
with (security_invoker = true)
as
select user_id, display_name, avatar_url, game_mode, variant, score, duration_ms, best_streak
from do_harita_avcisi.game_results
where daily_day = do_harita_avcisi.daily_today();

revoke all on do_harita_avcisi.daily_leaderboard from anon, authenticated;
grant select on do_harita_avcisi.daily_leaderboard to anon, authenticated;

/*
 * Oyuncunun bugünkü durumu: başlattığı modlar (bırakılanlar da hakkı kullanır), bitirdiklerinin sonucu, sırası ve soru
 * soru doğru/yanlış dizisi (paylaşım kareleri için), gün serisi ve yeni meydan okumaya kalan saniye. Seri: en az bir
 * meydan okuma bitirilen ardışık günler; bugün henüz oynanmadıysa dünden geriye sayılır.
 */
create or replace function do_harita_avcisi.my_daily()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_day date := do_harita_avcisi.daily_today();
  v_anchor date;
  v_streak integer;
begin
  if v_user_id is null then
    raise exception 'Günlük meydan okuma için giriş gerekir.';
  end if;

  v_anchor := case
    when exists (select 1 from do_harita_avcisi.game_results where user_id = v_user_id and daily_day = v_day) then v_day
    else v_day - 1
  end;

  select count(*) into v_streak
  from (
    select day, row_number() over (order by day desc) as position
    from (select distinct daily_day as day from do_harita_avcisi.game_results where user_id = v_user_id and daily_day <= v_anchor) as days
  ) as ordered
  where day = v_anchor - (position - 1)::integer;

  return jsonb_build_object(
    'day', v_day,
    'seconds_left', ceil(extract(epoch from (((v_day + 1)::timestamp at time zone 'Europe/Istanbul') - now())))::integer,
    'streak', v_streak,
    'started', coalesce((
      select jsonb_agg(jsonb_build_object('game_mode', game_mode, 'variant', variant))
      from do_harita_avcisi.game_rounds
      where user_id = v_user_id and daily_day = v_day
    ), '[]'::jsonb),
    'results', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'game_mode', mine.game_mode,
          'variant', mine.variant,
          'score', mine.score,
          'duration_ms', mine.duration_ms,
          'rank', 1 + (
            select count(*) from do_harita_avcisi.game_results other
            where other.daily_day = v_day and other.game_mode = mine.game_mode and other.variant = mine.variant
              and (other.score, -other.duration_ms, other.best_streak) > (mine.score, -mine.duration_ms, mine.best_streak)
          ),
          'players', (
            select count(*) from do_harita_avcisi.game_results other
            where other.daily_day = v_day and other.game_mode = mine.game_mode and other.variant = mine.variant
          ),
          'answers', coalesce((
            select jsonb_agg(is_correct order by position) from do_harita_avcisi.round_answers where result_id = mine.id
          ), '[]'::jsonb)
        )
      )
      from do_harita_avcisi.game_results mine
      where mine.user_id = v_user_id and mine.daily_day = v_day
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function do_harita_avcisi.daily_today() from public, anon, authenticated;
revoke all on function do_harita_avcisi.start_daily_round(text, text) from public, anon;
revoke all on function do_harita_avcisi.my_daily() from public, anon;
grant execute on function do_harita_avcisi.daily_today() to anon, authenticated;
grant execute on function do_harita_avcisi.start_daily_round(text, text) to authenticated;
grant execute on function do_harita_avcisi.my_daily() to authenticated;

-- Gerçek zamanlı abonelik: eski uygulama sürümleri sıralama panosunu bu yayınla canlı tutar. Yeni istemci game_results için
-- abone olmaz; eski sürümler kalkınca bu satır ve aşağıdaki yayın kaldırılabilir (alter publication ... drop table).
alter table do_harita_avcisi.game_results replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'do_harita_avcisi'
      and tablename = 'game_results'
  ) then
    alter publication supabase_realtime add table do_harita_avcisi.game_results;
  end if;
end;
$$;

-- ============================================================================================
-- Düello: iki oyuncu aynı sorularla aynı anda yarışır. Genel sıralamaya ve istatistiklere işlenmez.
--
-- Oyunun hakemi sunucudur: soruları seçer, her sorunun başlangıç anını tutar, cevapların doğruluğunu
-- ve kimin önce bildiğini kendi saatine göre belirler. Tarayıcı bu tablolara doğrudan erişemez; her
-- şeyi aşağıdaki fonksiyonlarla yapar. duel_state, çağıranın görmesi gerekeni döndürür: rakibin o
-- sorudaki cevabı, çağıran cevap verene ya da soru bitene kadar gizlidir.
--
-- Kurallar: 'snatch' (Kapan kazanır) ilk doğru bilen 1 puan alır ve soru biter; yanlış tıklayan o soruda
-- hakkını kaybeder. 'shared' (Herkes puan alır) doğru bilen 1 puan alır, ikisi de bildiyse hızlı olana +1.
-- Soru, iki oyuncu da cevaplayınca (snatch'te biri doğru bilince) ya da 15 saniye dolunca biter.
-- ============================================================================================

create table if not exists do_harita_avcisi.duels (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  -- Rövanşlar aynı seriye bağlanır; seri skoru bu kimlik üzerinden sayılır.
  series_id uuid not null,
  game_mode text not null check (game_mode in ('turkey', 'world', 'us', 'fr', 'de', 'it', 'es', 'mx', 'jp', 'br')),
  variant text not null check (variant in ('normal', 'hard', 'flags', 'plates', 'capitals', 'codes')),
  rule text not null check (rule in ('snatch', 'shared')),
  host_id uuid not null references auth.users(id) on delete cascade,
  host_name text not null,
  host_avatar text,
  host_ready boolean not null default false,
  host_seen_at timestamptz not null default now(),
  guest_id uuid references auth.users(id) on delete cascade,
  guest_name text,
  guest_avatar text,
  guest_ready boolean not null default false,
  guest_seen_at timestamptz,
  -- Rövanşta yalnızca eski rakip katılabilir.
  invited_id uuid references auth.users(id) on delete cascade,
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'finished')),
  question_index smallint not null default -1,
  question_started_at timestamptz,
  question_ended_at timestamptz,
  host_score smallint not null default 0,
  guest_score smallint not null default 0,
  winner_id uuid,
  finish_reason text check (finish_reason in ('completed', 'forfeit')),
  rematch_duel_id uuid references do_harita_avcisi.duels(id) on delete set null,
  rematch_by uuid,
  rematch_declined boolean not null default false,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists duels_series_id_idx on do_harita_avcisi.duels (series_id);

create table if not exists do_harita_avcisi.duel_questions (
  duel_id uuid not null references do_harita_avcisi.duels(id) on delete cascade,
  position smallint not null,
  location_id text not null,
  primary key (duel_id, position)
);

create table if not exists do_harita_avcisi.duel_answers (
  duel_id uuid not null references do_harita_avcisi.duels(id) on delete cascade,
  position smallint not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  selected_id text not null,
  is_correct boolean not null,
  response_ms integer not null,
  points smallint not null default 0,
  answered_at timestamptz not null default now(),
  primary key (duel_id, position, user_id)
);

alter table do_harita_avcisi.duels enable row level security;
alter table do_harita_avcisi.duel_questions enable row level security;
alter table do_harita_avcisi.duel_answers enable row level security;
revoke all on do_harita_avcisi.duels from anon, authenticated;
revoke all on do_harita_avcisi.duel_questions from anon, authenticated;
revoke all on do_harita_avcisi.duel_answers from anon, authenticated;

-- duel_pool:başla (scripts/generate-duel-pools.mjs üretir; elle düzenlemeyin)
-- Düello sorularının seçildiği havuzlar. Türkiye'de 81 il (plaka), dünyada lib/world-countries.ts'teki
-- Normal havuzu (58 ülke) ya da tamamı (179 ülke); Bayrak düellosu tamamından, Başkent düellosu
-- lib/world-capitals.ts'te başkenti olan 174 ülkeden sorulur. Ülke paketlerinde her türde
-- paketin bütün bölümleri (us 50, de 16, fr 96, it 110, es 50, mx 32, br 27, jp 47).
create or replace function do_harita_avcisi.duel_pool(p_game_mode text, p_variant text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case
    when p_game_mode = 'turkey' then array(select plate::text from generate_series(1, 81) as plate)
    when p_game_mode = 'us' then array[
      'ak', 'al', 'ar', 'az', 'ca', 'co', 'ct', 'de', 'fl', 'ga', 'hi', 'ia', 'id', 'il', 'in', 'ks',
      'ky', 'la', 'ma', 'md', 'me', 'mi', 'mn', 'mo', 'ms', 'mt', 'nc', 'nd', 'ne', 'nh', 'nj', 'nm',
      'nv', 'ny', 'oh', 'ok', 'or', 'pa', 'ri', 'sc', 'sd', 'tn', 'tx', 'ut', 'va', 'vt', 'wa', 'wi',
      'wv', 'wy'
    ]
    when p_game_mode = 'de' then array[
      'bb', 'be', 'bw', 'by', 'hb', 'he', 'hh', 'mv', 'ni', 'nw', 'rp', 'sh', 'sl', 'sn', 'st', 'th'
    ]
    when p_game_mode = 'fr' then array[
      '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13', '14', '15', '16',
      '17', '18', '19', '21', '22', '23', '24', '25', '26', '27', '28', '29', '2a', '2b', '30', '31',
      '32', '33', '34', '35', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46', '47',
      '48', '49', '50', '51', '52', '53', '54', '55', '56', '57', '58', '59', '60', '61', '62', '63',
      '64', '65', '66', '67', '68', '69', '70', '71', '72', '73', '74', '75', '76', '77', '78', '79',
      '80', '81', '82', '83', '84', '85', '86', '87', '88', '89', '90', '91', '92', '93', '94', '95'
    ]
    when p_game_mode = 'it' then array[
      'ag', 'al', 'an', 'ao', 'ap', 'aq', 'ar', 'at', 'av', 'ba', 'bg', 'bi', 'bl', 'bn', 'bo', 'br',
      'bs', 'bt', 'bz', 'ca', 'cb', 'ce', 'ch', 'ci', 'cl', 'cn', 'co', 'cr', 'cs', 'ct', 'cz', 'en',
      'fc', 'fe', 'fg', 'fi', 'fm', 'fr', 'ge', 'go', 'gr', 'im', 'is', 'kr', 'lc', 'le', 'li', 'lo',
      'lt', 'lu', 'mb', 'mc', 'me', 'mi', 'mn', 'mo', 'ms', 'mt', 'na', 'no', 'nu', 'og', 'or', 'ot',
      'pa', 'pc', 'pd', 'pe', 'pg', 'pi', 'pn', 'po', 'pr', 'pt', 'pu', 'pv', 'pz', 'ra', 'rc', 're',
      'rg', 'ri', 'rm', 'rn', 'ro', 'sa', 'si', 'so', 'sp', 'sr', 'ss', 'sv', 'ta', 'te', 'tn', 'to',
      'tp', 'tr', 'ts', 'tv', 'ud', 'va', 'vb', 'vc', 've', 'vi', 'vr', 'vs', 'vt', 'vv'
    ]
    when p_game_mode = 'es' then array[
      'a', 'ab', 'al', 'av', 'b', 'ba', 'bi', 'bu', 'c', 'ca', 'cc', 'co', 'cr', 'cs', 'cu', 'gc',
      'gi', 'gr', 'gu', 'h', 'hu', 'j', 'l', 'le', 'lo', 'lu', 'm', 'ma', 'mu', 'na', 'o', 'or',
      'p', 'pm', 'po', 's', 'sa', 'se', 'sg', 'so', 'ss', 't', 'te', 'tf', 'to', 'v', 'va', 'vi',
      'z', 'za'
    ]
    when p_game_mode = 'mx' then array[
      'agu', 'bcn', 'bcs', 'cam', 'chh', 'chp', 'cmx', 'coa', 'col', 'dur', 'gro', 'gua', 'hid', 'jal', 'mex', 'mic',
      'mor', 'nay', 'nle', 'oax', 'pue', 'que', 'roo', 'sin', 'slp', 'son', 'tab', 'tam', 'tla', 'ver', 'yuc', 'zac'
    ]
    when p_game_mode = 'br' then array[
      'ac', 'al', 'am', 'ap', 'ba', 'ce', 'df', 'es', 'go', 'ma', 'mg', 'ms', 'mt', 'pa', 'pb', 'pe',
      'pi', 'pr', 'rj', 'rn', 'ro', 'rr', 'rs', 'sc', 'se', 'sp', 'to'
    ]
    when p_game_mode = 'jp' then array[
      '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13', '14', '15', '16',
      '17', '18', '19', '20', '21', '22', '23', '24', '25', '26', '27', '28', '29', '30', '31', '32',
      '33', '34', '35', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46', '47'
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

/* Oyuncunun sıralamada ve düelloda görünen adı ve fotoğrafı (lib/game.ts'teki playerFromUser ile aynı sıra). */
create or replace function do_harita_avcisi.player_profile(p_user_id uuid, out display_name text, out avatar_url text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce(
      nullif(trim(raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(raw_user_meta_data ->> 'name'), ''),
      nullif(trim(raw_user_meta_data ->> 'display_name'), ''),
      nullif(trim(email), ''),
      'Oyuncu'
    ),
    coalesce(nullif(raw_user_meta_data ->> 'avatar_url', ''), nullif(raw_user_meta_data ->> 'picture', ''))
  from auth.users
  where id = p_user_id;
$$;

/* Düello kodu: 6 karakter; birbirine karışan O/0 ve I/1 kullanılmaz. */
create or replace function do_harita_avcisi.duel_new_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  c_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
begin
  loop
    select string_agg(substr(c_alphabet, 1 + floor(random() * length(c_alphabet))::int, 1), '')
    into v_code
    from generate_series(1, 6);
    exit when not exists (select 1 from do_harita_avcisi.duels where code = v_code);
  end loop;
  return v_code;
end;
$$;

/* Düello ve odada seçilebilen harita ve türler; ülke paketlerinde start_round'daki kuralın aynısı (lib/packs hasCodes / hasSeats). */
create or replace function do_harita_avcisi.duel_check_settings(p_game_mode text, p_variant text, p_rule text)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if not (
    (p_game_mode = 'turkey' and p_variant in ('normal', 'plates'))
    or (p_game_mode = 'world' and p_variant in ('normal', 'hard', 'flags', 'capitals'))
    or (p_game_mode in ('us', 'fr', 'br') and p_variant in ('normal', 'codes', 'capitals'))
    or (p_game_mode = 'it' and p_variant in ('normal', 'codes'))
    or (p_game_mode in ('de', 'mx', 'jp') and p_variant in ('normal', 'capitals'))
    or (p_game_mode = 'es' and p_variant = 'normal')
  ) or p_rule not in ('snatch', 'shared') then
    raise exception 'Geçersiz düello ayarı.';
  end if;
end;
$$;

/*
 * Açık sorunun kapanışı: 'shared' kuralında ikisi de doğru bildiyse hızlı olana +1 verilir, skorlar
 * cevaplardaki puanlardan yeniden toplanır ve sorunun bittiği an yazılır. Satır kilitliyken çağrılır.
 */
create or replace function do_harita_avcisi.duel_close_question(p_duel do_harita_avcisi.duels)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_faster uuid;
begin
  if p_duel.rule = 'shared' then
    select user_id into v_faster
    from do_harita_avcisi.duel_answers
    where duel_id = p_duel.id and position = p_duel.question_index and is_correct
    order by response_ms, answered_at
    limit 1;
    if v_faster is not null and (
      select count(*) from do_harita_avcisi.duel_answers
      where duel_id = p_duel.id and position = p_duel.question_index and is_correct
    ) = 2 then
      update do_harita_avcisi.duel_answers set points = points + 1
      where duel_id = p_duel.id and position = p_duel.question_index and user_id = v_faster;
    end if;
  end if;

  update do_harita_avcisi.duels set
    question_ended_at = now(),
    host_score = coalesce((select sum(points) from do_harita_avcisi.duel_answers where duel_id = p_duel.id and user_id = p_duel.host_id), 0),
    guest_score = coalesce((select sum(points) from do_harita_avcisi.duel_answers where duel_id = p_duel.id and user_id = p_duel.guest_id), 0)
  where id = p_duel.id;
end;
$$;

/*
 * Düellonun çağıranın gözünden görünüşü. Rakibin açık sorudaki cevabının yeri ve doğruluğu, çağıran
 * cevap verene ya da soru bitene kadar gizlenir; yalnızca cevapladığı bilinir. Sorunun kendisi de
 * başlama anı gelmeden (geri sayım sırasında) gösterilmez.
 */
create or replace function do_harita_avcisi.duel_state(p_duel_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c_online_ms constant integer := 10000;
  v_user_id uuid := auth.uid();
  v_duel do_harita_avcisi.duels;
  v_rematch do_harita_avcisi.duels;
  v_i_answered boolean;
begin
  select * into v_duel from do_harita_avcisi.duels where id = p_duel_id;
  if not found then
    return null;
  end if;

  select exists (
    select 1 from do_harita_avcisi.duel_answers
    where duel_id = v_duel.id and position = v_duel.question_index and user_id = v_user_id
  ) into v_i_answered;

  if v_duel.rematch_duel_id is not null then
    select * into v_rematch from do_harita_avcisi.duels where id = v_duel.rematch_duel_id;
  end if;

  return jsonb_build_object(
    'code', v_duel.code,
    'status', v_duel.status,
    'game_mode', v_duel.game_mode,
    'variant', v_duel.variant,
    'rule', v_duel.rule,
    'server_now', now(),
    'me', case when v_user_id = v_duel.host_id then 'host' when v_user_id = v_duel.guest_id then 'guest' end,
    'host', jsonb_build_object(
      'id', v_duel.host_id, 'name', v_duel.host_name, 'avatar', v_duel.host_avatar, 'ready', v_duel.host_ready,
      'score', v_duel.host_score, 'online', v_duel.host_seen_at > now() - make_interval(secs => c_online_ms / 1000.0)
    ),
    'guest', case when v_duel.guest_id is null then null else jsonb_build_object(
      'id', v_duel.guest_id, 'name', v_duel.guest_name, 'avatar', v_duel.guest_avatar, 'ready', v_duel.guest_ready,
      'score', v_duel.guest_score, 'online', coalesce(v_duel.guest_seen_at > now() - make_interval(secs => c_online_ms / 1000.0), false)
    ) end,
    'question_index', v_duel.question_index,
    'question_started_at', v_duel.question_started_at,
    'question_ended_at', v_duel.question_ended_at,
    -- Başlamış soruların yerleri; açık soru ancak başlama anından sonra görünür.
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object('position', q.position, 'location', q.location_id) order by q.position)
      from do_harita_avcisi.duel_questions q
      where q.duel_id = v_duel.id
        and (q.position < v_duel.question_index
          or (q.position = v_duel.question_index and v_duel.question_started_at <= now())
          or v_duel.status = 'finished')
    ), '[]'::jsonb),
    'answers', coalesce((
      select jsonb_agg(
        case
          when a.user_id = v_user_id or a.position < v_duel.question_index or v_duel.question_ended_at is not null
            or v_duel.status = 'finished' or v_i_answered
          then jsonb_build_object('position', a.position, 'user_id', a.user_id, 'selected', a.selected_id,
            'correct', a.is_correct, 'response_ms', a.response_ms, 'points', a.points)
          else jsonb_build_object('position', a.position, 'user_id', a.user_id, 'selected', null,
            'correct', null, 'response_ms', null, 'points', null)
        end
        order by a.position, a.answered_at)
      from do_harita_avcisi.duel_answers a
      where a.duel_id = v_duel.id
    ), '[]'::jsonb),
    'winner_id', v_duel.winner_id,
    'finish_reason', v_duel.finish_reason,
    'rematch', case when v_duel.rematch_duel_id is null then null else jsonb_build_object(
      'code', v_rematch.code, 'by', v_duel.rematch_by, 'declined', v_duel.rematch_declined,
      'game_mode', v_rematch.game_mode, 'variant', v_rematch.variant, 'rule', v_rematch.rule
    ) end,
    -- Seri skoru, bu düellonun ev sahibi ve misafirine göre.
    'series', jsonb_build_object(
      'host_wins', (select count(*) from do_harita_avcisi.duels d where d.series_id = v_duel.series_id and d.status = 'finished' and d.winner_id = v_duel.host_id),
      'guest_wins', (select count(*) from do_harita_avcisi.duels d where d.series_id = v_duel.series_id and d.status = 'finished' and d.winner_id = v_duel.guest_id)
    )
  );
end;
$$;

create or replace function do_harita_avcisi.duel_for_player(p_code text)
returns do_harita_avcisi.duels
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_duel do_harita_avcisi.duels;
begin
  if auth.uid() is null then
    raise exception 'Düello için giriş gerekir.';
  end if;
  select * into v_duel from do_harita_avcisi.duels where code = upper(trim(p_code)) for update;
  if not found then
    raise exception 'Düello bulunamadı.';
  end if;
  if auth.uid() is distinct from v_duel.host_id and auth.uid() is distinct from v_duel.guest_id then
    raise exception 'Bu düellonun oyuncusu değilsin.';
  end if;
  return v_duel;
end;
$$;

create or replace function do_harita_avcisi.create_duel(p_game_mode text, p_variant text, p_rule text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile record;
  v_id uuid := gen_random_uuid();
  v_code text;
begin
  if v_user_id is null then
    raise exception 'Düello kurmak için giriş gerekir.';
  end if;
  perform do_harita_avcisi.duel_check_settings(p_game_mode, p_variant, p_rule);
  select * into v_profile from do_harita_avcisi.player_profile(v_user_id);
  v_code := do_harita_avcisi.duel_new_code();
  insert into do_harita_avcisi.duels (id, code, series_id, game_mode, variant, rule, host_id, host_name, host_avatar)
  values (v_id, v_code, v_id, p_game_mode, p_variant, p_rule, v_user_id, coalesce(v_profile.display_name, 'Oyuncu'), v_profile.avatar_url);
  return v_code;
end;
$$;

/* Bağlantıyla gelen oyuncuyu misafir olarak oturtur. Zaten oyuncuysa yalnızca durumu döndürür. */
create or replace function do_harita_avcisi.join_duel(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_duel do_harita_avcisi.duels;
  v_profile record;
begin
  if v_user_id is null then
    raise exception 'Düelloya katılmak için giriş gerekir.';
  end if;
  select * into v_duel from do_harita_avcisi.duels where code = upper(trim(p_code)) for update;
  if not found then
    raise exception 'Düello bulunamadı.';
  end if;
  if v_user_id = v_duel.host_id or v_user_id = v_duel.guest_id then
    return do_harita_avcisi.duel_state(v_duel.id);
  end if;
  if v_duel.guest_id is not null or v_duel.status <> 'lobby' then
    raise exception 'Bu düello dolu.';
  end if;
  if v_duel.invited_id is not null and v_duel.invited_id <> v_user_id then
    raise exception 'Bu rövanş başka bir oyuncuya ait.';
  end if;
  select * into v_profile from do_harita_avcisi.player_profile(v_user_id);
  update do_harita_avcisi.duels set
    guest_id = v_user_id,
    guest_name = coalesce(v_profile.display_name, 'Oyuncu'),
    guest_avatar = v_profile.avatar_url,
    guest_seen_at = now()
  where id = v_duel.id;
  return do_harita_avcisi.duel_state(v_duel.id);
end;
$$;

create or replace function do_harita_avcisi.duel_ready(p_code text, p_ready boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_duel do_harita_avcisi.duels := do_harita_avcisi.duel_for_player(p_code);
begin
  if v_duel.status = 'lobby' then
    if auth.uid() = v_duel.host_id then
      update do_harita_avcisi.duels set host_ready = p_ready, host_seen_at = now() where id = v_duel.id;
    else
      update do_harita_avcisi.duels set guest_ready = p_ready, guest_seen_at = now() where id = v_duel.id;
    end if;
  end if;
  return do_harita_avcisi.duel_tick(p_code);
end;
$$;

/*
 * Oyunun saati. İki tarayıcı da düzenli aralıklarla çağırır: çağıranın hâlâ bağlı olduğunu kaydeder,
 * zamanı gelen geçişi yapar (ikisi de hazırsa düelloyu başlatır, 15 saniyesi dolan soruyu kapatır,
 * gösterimi biten sorudan sonrakine geçer) ve 30 saniyedir sesi çıkmayan rakibe karşı hükmen galibiyet
 * verir. Satır kilitli olduğu için aynı geçiş iki kez yapılmaz.
 */
create or replace function do_harita_avcisi.duel_tick(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_questions constant integer := 10;
  c_question_ms constant integer := 15000;
  c_reveal_ms constant integer := 3000;
  c_countdown_ms constant integer := 3000;
  c_forfeit_ms constant integer := 30000;
  v_duel do_harita_avcisi.duels := do_harita_avcisi.duel_for_player(p_code);
  v_is_host boolean := auth.uid() = v_duel.host_id;
  v_opponent_seen timestamptz;
begin
  if v_is_host then
    update do_harita_avcisi.duels set host_seen_at = now() where id = v_duel.id;
  else
    update do_harita_avcisi.duels set guest_seen_at = now() where id = v_duel.id;
  end if;

  if v_duel.status = 'lobby' then
    if v_duel.guest_id is not null and v_duel.host_ready and v_duel.guest_ready then
      insert into do_harita_avcisi.duel_questions (duel_id, position, location_id)
      select v_duel.id, (row_number() over () - 1)::smallint, location_id
      from (
        select location_id from unnest(do_harita_avcisi.duel_pool(v_duel.game_mode, v_duel.variant)) as location_id
        order by random()
        limit c_questions
      ) as picked;
      update do_harita_avcisi.duels set
        status = 'playing',
        question_index = 0,
        question_started_at = now() + make_interval(secs => c_countdown_ms / 1000.0),
        question_ended_at = null
      where id = v_duel.id;
    end if;
    return do_harita_avcisi.duel_state(v_duel.id);
  end if;

  if v_duel.status = 'playing' then
    v_opponent_seen := case when v_is_host then v_duel.guest_seen_at else v_duel.host_seen_at end;
    if v_opponent_seen < now() - make_interval(secs => c_forfeit_ms / 1000.0) then
      update do_harita_avcisi.duels set status = 'finished', finished_at = now(), winner_id = auth.uid(), finish_reason = 'forfeit'
      where id = v_duel.id;
      return do_harita_avcisi.duel_state(v_duel.id);
    end if;

    if v_duel.question_ended_at is null
      and now() >= v_duel.question_started_at + make_interval(secs => c_question_ms / 1000.0) then
      perform do_harita_avcisi.duel_close_question(v_duel);
      select * into v_duel from do_harita_avcisi.duels where id = v_duel.id;
    end if;

    if v_duel.question_ended_at is not null
      and now() >= v_duel.question_ended_at + make_interval(secs => c_reveal_ms / 1000.0) then
      if v_duel.question_index >= c_questions - 1 then
        update do_harita_avcisi.duels set
          status = 'finished',
          finished_at = now(),
          finish_reason = 'completed',
          winner_id = case
            when v_duel.host_score > v_duel.guest_score then v_duel.host_id
            when v_duel.guest_score > v_duel.host_score then v_duel.guest_id
          end
        where id = v_duel.id;
      else
        update do_harita_avcisi.duels set
          question_index = v_duel.question_index + 1,
          question_started_at = now(),
          question_ended_at = null
        where id = v_duel.id;
      end if;
    end if;
  end if;

  return do_harita_avcisi.duel_state(v_duel.id);
end;
$$;

/* Açık soruya cevap. Doğruluğu ve cevap süresini sunucu belirler; her oyuncunun soru başına tek hakkı var. */
create or replace function do_harita_avcisi.duel_answer(p_code text, p_position integer, p_selected text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_question_ms constant integer := 15000;
  -- Süre dolmak üzereyken verilen cevap ağda gecikirse kaybolmasın.
  c_grace_ms constant integer := 500;
  v_duel do_harita_avcisi.duels := do_harita_avcisi.duel_for_player(p_code);
  v_correct_id text;
  v_is_correct boolean;
  v_answers integer;
begin
  if v_duel.status <> 'playing' or p_position <> v_duel.question_index then
    return do_harita_avcisi.duel_tick(p_code);
  end if;
  if v_duel.question_ended_at is not null
    or now() < v_duel.question_started_at
    or now() > v_duel.question_started_at + make_interval(secs => (c_question_ms + c_grace_ms) / 1000.0)
    or exists (select 1 from do_harita_avcisi.duel_answers where duel_id = v_duel.id and position = p_position and user_id = auth.uid())
  then
    return do_harita_avcisi.duel_tick(p_code);
  end if;

  select location_id into v_correct_id from do_harita_avcisi.duel_questions where duel_id = v_duel.id and position = p_position;
  v_is_correct := p_selected = v_correct_id;

  insert into do_harita_avcisi.duel_answers (duel_id, position, user_id, selected_id, is_correct, response_ms, points)
  values (
    v_duel.id, p_position, auth.uid(), coalesce(p_selected, ''), v_is_correct,
    greatest(0, floor(extract(epoch from (now() - v_duel.question_started_at)) * 1000))::integer,
    case when v_is_correct then 1 else 0 end
  );

  select count(*) into v_answers from do_harita_avcisi.duel_answers where duel_id = v_duel.id and position = p_position;
  if (v_duel.rule = 'snatch' and v_is_correct) or v_answers = 2 then
    perform do_harita_avcisi.duel_close_question(v_duel);
  end if;

  return do_harita_avcisi.duel_tick(p_code);
end;
$$;

/*
 * Rövanş: çağıran, aynı ya da farklı ayarlarla yeni bir düello kurar; eski rakip davetli olur ve
 * yalnızca o katılabilir. Rakip de aynı anda istediyse yeni düello kurulmaz, var olanın kodu döner.
 */
create or replace function do_harita_avcisi.duel_rematch(p_code text, p_game_mode text, p_variant text, p_rule text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_duel do_harita_avcisi.duels := do_harita_avcisi.duel_for_player(p_code);
  v_user_id uuid := auth.uid();
  v_opponent uuid;
  v_profile record;
  v_id uuid := gen_random_uuid();
  v_code text;
begin
  if v_duel.status <> 'finished' then
    raise exception 'Düello bitmeden rövanş istenemez.';
  end if;
  if v_duel.rematch_duel_id is not null and not v_duel.rematch_declined then
    return (select code from do_harita_avcisi.duels where id = v_duel.rematch_duel_id);
  end if;
  perform do_harita_avcisi.duel_check_settings(p_game_mode, p_variant, p_rule);

  v_opponent := case when v_user_id = v_duel.host_id then v_duel.guest_id else v_duel.host_id end;
  select * into v_profile from do_harita_avcisi.player_profile(v_user_id);
  v_code := do_harita_avcisi.duel_new_code();
  insert into do_harita_avcisi.duels (id, code, series_id, game_mode, variant, rule, host_id, host_name, host_avatar, invited_id)
  values (v_id, v_code, v_duel.series_id, p_game_mode, p_variant, p_rule, v_user_id,
    coalesce(v_profile.display_name, 'Oyuncu'), v_profile.avatar_url, v_opponent);
  update do_harita_avcisi.duels set rematch_duel_id = v_id, rematch_by = v_user_id, rematch_declined = false where id = v_duel.id;
  return v_code;
end;
$$;

create or replace function do_harita_avcisi.duel_decline_rematch(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_duel do_harita_avcisi.duels := do_harita_avcisi.duel_for_player(p_code);
begin
  if v_duel.rematch_duel_id is not null and v_duel.rematch_by <> auth.uid() then
    update do_harita_avcisi.duels set rematch_declined = true where id = v_duel.id;
  end if;
  return do_harita_avcisi.duel_state(v_duel.id);
end;
$$;

-- Tarayıcının çağırabildiği düello fonksiyonları; yardımcılar dışarıya kapalı.
revoke all on function do_harita_avcisi.duel_pool(text, text) from public, anon, authenticated;
revoke all on function do_harita_avcisi.player_profile(uuid) from public, anon, authenticated;
revoke all on function do_harita_avcisi.duel_new_code() from public, anon, authenticated;
revoke all on function do_harita_avcisi.duel_check_settings(text, text, text) from public, anon, authenticated;
revoke all on function do_harita_avcisi.duel_close_question(do_harita_avcisi.duels) from public, anon, authenticated;
revoke all on function do_harita_avcisi.duel_state(uuid) from public, anon, authenticated;
revoke all on function do_harita_avcisi.duel_for_player(text) from public, anon, authenticated;
revoke all on function do_harita_avcisi.create_duel(text, text, text) from public, anon;
revoke all on function do_harita_avcisi.join_duel(text) from public, anon;
revoke all on function do_harita_avcisi.duel_ready(text, boolean) from public, anon;
revoke all on function do_harita_avcisi.duel_tick(text) from public, anon;
revoke all on function do_harita_avcisi.duel_answer(text, integer, text) from public, anon;
revoke all on function do_harita_avcisi.duel_rematch(text, text, text, text) from public, anon;
revoke all on function do_harita_avcisi.duel_decline_rematch(text) from public, anon;
grant execute on function do_harita_avcisi.create_duel(text, text, text) to authenticated;
grant execute on function do_harita_avcisi.join_duel(text) to authenticated;
grant execute on function do_harita_avcisi.duel_ready(text, boolean) to authenticated;
grant execute on function do_harita_avcisi.duel_tick(text) to authenticated;
grant execute on function do_harita_avcisi.duel_answer(text, integer, text) to authenticated;
grant execute on function do_harita_avcisi.duel_rematch(text, text, text, text) to authenticated;
grant execute on function do_harita_avcisi.duel_decline_rematch(text) to authenticated;

-- ============================================================================================
-- Oda: bir grup, aynı sorularla kendi içinde yarışır. Oda sahibi haritayı, modu, tur sayısını (1/3/5),
-- süreyi (15/30/60 dk) ve en fazla katılımcıyı (2-50) seçer. Katılım yalnızca lobide açıktır; sahip
-- "Başlat" deyince süre işler ve herkes turlarını sırayla, dilediği anda oynar. Her tur normal bir
-- yarış turudur (10 soru, 120 saniye): start_room_round ile açılır, finish_round ile doğrulanıp kaydedilir,
-- bu yüzden genel sıralamaya ve istatistiklere de işlenir. Her turun soruları odadaki herkes için aynıdır
-- ve tur başlayana kadar gizlidir; her tur bir kez oynanır, başlatılıp bırakılan tur 0 sayılır.
-- ============================================================================================

create table if not exists do_harita_avcisi.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null check (char_length(name) between 1 and 30),
  game_mode text not null check (game_mode in ('turkey', 'world', 'us', 'fr', 'de', 'it', 'es', 'mx', 'jp', 'br')),
  variant text not null check (variant in ('normal', 'hard', 'flags', 'plates', 'capitals', 'codes')),
  round_count smallint not null check (round_count in (1, 3, 5)),
  duration_minutes smallint not null check (duration_minutes in (15, 30, 60)),
  max_players smallint not null check (max_players between 2 and 50),
  host_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists rooms_host_id_idx on do_harita_avcisi.rooms (host_id);

create table if not exists do_harita_avcisi.room_players (
  room_id uuid not null references do_harita_avcisi.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  avatar_url text,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists do_harita_avcisi.room_questions (
  room_id uuid not null references do_harita_avcisi.rooms(id) on delete cascade,
  round_no smallint not null,
  position smallint not null,
  location_id text not null,
  primary key (room_id, round_no, position)
);

-- Yarış turları ve sonuçları odaya bağlanabilir; oda dışındaki turlarda boş kalır.
alter table do_harita_avcisi.game_rounds
  add column if not exists room_id uuid references do_harita_avcisi.rooms(id) on delete set null,
  add column if not exists room_round smallint;
alter table do_harita_avcisi.game_results
  add column if not exists room_id uuid references do_harita_avcisi.rooms(id) on delete set null,
  add column if not exists room_round smallint;

-- Her oyuncu odadaki her turu bir kez başlatabilir.
create unique index if not exists game_rounds_room_round_user_idx
on do_harita_avcisi.game_rounds (room_id, room_round, user_id) where room_id is not null;

create index if not exists game_results_room_id_idx on do_harita_avcisi.game_results (room_id) where room_id is not null;

alter table do_harita_avcisi.rooms enable row level security;
alter table do_harita_avcisi.room_players enable row level security;
alter table do_harita_avcisi.room_questions enable row level security;
revoke all on do_harita_avcisi.rooms from anon, authenticated;
revoke all on do_harita_avcisi.room_players from anon, authenticated;
revoke all on do_harita_avcisi.room_questions from anon, authenticated;

/* Odanın durumu: lobide, oyunda ya da bitti. Başlatılmayan oda 24 saat sonra kapanmış sayılır. */
create or replace function do_harita_avcisi.room_status(p_room do_harita_avcisi.rooms)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_room.started_at is null and p_room.created_at < now() - interval '24 hours' then 'finished'
    when p_room.started_at is null then 'lobby'
    when now() < p_room.ends_at then 'playing'
    else 'finished'
  end;
$$;

/*
 * Odanın çağıranın gözünden görünüşü: ayarlar, oyuncular ve oda sıralaması. Sıralamada her oyuncunun
 * tur tur puanı ve süresi, toplam puanı ve toplam süresi var; toplam puana, eşitlikte toplam süreye göre
 * dizilir. Oyuncunun bıraktığı ya da başlatılıp 150 saniyede bitirilmeyen tur "yarım" sayılır: 0 puan, 120 saniye.
 */
create or replace function do_harita_avcisi.room_state(p_room_id uuid, p_join_error text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c_round_ms constant integer := 120000;
  v_user_id uuid := auth.uid();
  v_room do_harita_avcisi.rooms;
  v_status text;
begin
  select * into v_room from do_harita_avcisi.rooms where id = p_room_id;
  if not found then
    return null;
  end if;
  v_status := do_harita_avcisi.room_status(v_room);

  return jsonb_build_object(
    'code', v_room.code,
    'name', v_room.name,
    'game_mode', v_room.game_mode,
    'variant', v_room.variant,
    'round_count', v_room.round_count,
    'duration_minutes', v_room.duration_minutes,
    'max_players', v_room.max_players,
    'status', v_status,
    'started_at', v_room.started_at,
    'ends_at', v_room.ends_at,
    'server_now', now(),
    'host_id', v_room.host_id,
    'is_member', exists (select 1 from do_harita_avcisi.room_players where room_id = v_room.id and user_id = v_user_id),
    'join_error', p_join_error,
    'players', coalesce((
      select jsonb_agg(player order by (player ->> 'total_score')::int desc, (player ->> 'total_duration_ms')::int, player ->> 'joined_at')
      from (
        select jsonb_build_object(
          'id', rp.user_id,
          'name', rp.display_name,
          'avatar', rp.avatar_url,
          'joined_at', rp.joined_at,
          'rounds', coalesce((
            select jsonb_agg(jsonb_build_object(
              'round', r.room_round,
              'status', case when res.id is not null then 'done'
                when r.finished_at is not null or r.started_at < now() - make_interval(secs => (c_round_ms + 30000) / 1000.0) then 'abandoned'
                else 'playing' end,
              'score', coalesce(res.score, 0),
              'duration_ms', case when res.id is not null then res.duration_ms else c_round_ms end
            ) order by r.room_round)
            from do_harita_avcisi.game_rounds r
            left join do_harita_avcisi.game_results res on res.room_id = r.room_id and res.room_round = r.room_round and res.user_id = r.user_id
            where r.room_id = v_room.id and r.user_id = rp.user_id
          ), '[]'::jsonb),
          'total_score', coalesce((
            select sum(res.score) from do_harita_avcisi.game_results res where res.room_id = v_room.id and res.user_id = rp.user_id
          ), 0),
          'total_duration_ms', coalesce((
            select sum(case when res.id is not null then res.duration_ms else c_round_ms end)
            from do_harita_avcisi.game_rounds r
            left join do_harita_avcisi.game_results res on res.room_id = r.room_id and res.room_round = r.room_round and res.user_id = r.user_id
            where r.room_id = v_room.id and r.user_id = rp.user_id
          ), 0)
        ) as player
        from do_harita_avcisi.room_players rp
        where rp.room_id = v_room.id
      ) as players
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function do_harita_avcisi.room_by_code(p_code text, p_lock boolean default false)
returns do_harita_avcisi.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room do_harita_avcisi.rooms;
begin
  if auth.uid() is null then
    raise exception 'Oda için giriş gerekir.';
  end if;
  if p_lock then
    select * into v_room from do_harita_avcisi.rooms where code = upper(trim(p_code)) for update;
  else
    select * into v_room from do_harita_avcisi.rooms where code = upper(trim(p_code));
  end if;
  if not found then
    raise exception 'Oda bulunamadı.';
  end if;
  return v_room;
end;
$$;

create or replace function do_harita_avcisi.create_room(
  p_name text, p_game_mode text, p_variant text, p_round_count integer, p_duration_minutes integer, p_max_players integer
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_open_rooms constant integer := 3;
  v_user_id uuid := auth.uid();
  v_profile record;
  v_id uuid := gen_random_uuid();
  v_code text;
begin
  if v_user_id is null then
    raise exception 'Oda kurmak için giriş gerekir.';
  end if;
  perform do_harita_avcisi.duel_check_settings(p_game_mode, p_variant, 'snatch');
  if p_round_count not in (1, 3, 5) or p_duration_minutes not in (15, 30, 60) or p_max_players not between 2 and 50
    or char_length(trim(coalesce(p_name, ''))) not between 1 and 30 then
    raise exception 'Geçersiz oda ayarı.';
  end if;
  if (select count(*) from do_harita_avcisi.rooms r where r.host_id = v_user_id and do_harita_avcisi.room_status(r) <> 'finished') >= c_max_open_rooms then
    raise exception 'Aynı anda en fazla % açık odan olabilir.', c_max_open_rooms;
  end if;

  select * into v_profile from do_harita_avcisi.player_profile(v_user_id);
  -- Oda kodları düello kodlarıyla aynı alfabeden; ikisi ayrı tablolarda olduğu için çakışmaları sorun değil.
  loop
    v_code := do_harita_avcisi.duel_new_code();
    exit when not exists (select 1 from do_harita_avcisi.rooms where code = v_code);
  end loop;
  insert into do_harita_avcisi.rooms (id, code, name, game_mode, variant, round_count, duration_minutes, max_players, host_id)
  values (v_id, v_code, trim(p_name), p_game_mode, p_variant, p_round_count, p_duration_minutes, p_max_players, v_user_id);
  insert into do_harita_avcisi.room_players (room_id, user_id, display_name, avatar_url)
  values (v_id, v_user_id, coalesce(v_profile.display_name, 'Oyuncu'), v_profile.avatar_url);
  return v_code;
end;
$$;

/*
 * Odaya katılır. Oyuncu zaten odadaysa ya da katılamıyorsa (oda başlamış, bitmiş ya da dolu) hata vermez;
 * durumu, katılamama nedeniyle birlikte döndürür ki bağlantıyı açan sıralamayı yine de görebilsin.
 */
create or replace function do_harita_avcisi.join_room(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_room do_harita_avcisi.rooms := do_harita_avcisi.room_by_code(p_code, true);
  v_profile record;
begin
  if exists (select 1 from do_harita_avcisi.room_players where room_id = v_room.id and user_id = v_user_id) then
    return do_harita_avcisi.room_state(v_room.id);
  end if;
  if do_harita_avcisi.room_status(v_room) <> 'lobby' then
    return do_harita_avcisi.room_state(v_room.id, 'Oda başladı; yeni oyuncu katılamaz.');
  end if;
  if (select count(*) from do_harita_avcisi.room_players where room_id = v_room.id) >= v_room.max_players then
    return do_harita_avcisi.room_state(v_room.id, 'Oda dolu.');
  end if;
  select * into v_profile from do_harita_avcisi.player_profile(v_user_id);
  insert into do_harita_avcisi.room_players (room_id, user_id, display_name, avatar_url)
  values (v_room.id, v_user_id, coalesce(v_profile.display_name, 'Oyuncu'), v_profile.avatar_url);
  return do_harita_avcisi.room_state(v_room.id);
end;
$$;

create or replace function do_harita_avcisi.get_room(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return do_harita_avcisi.room_state((do_harita_avcisi.room_by_code(p_code)).id);
end;
$$;

/* Oda sahibi başlatır: her turun soruları seçilir (turlar arasında tekrar yok) ve süre işlemeye başlar. */
create or replace function do_harita_avcisi.start_room(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_questions constant integer := 10;
  v_room do_harita_avcisi.rooms := do_harita_avcisi.room_by_code(p_code, true);
begin
  if auth.uid() <> v_room.host_id then
    raise exception 'Odayı yalnızca oda sahibi başlatabilir.';
  end if;
  if do_harita_avcisi.room_status(v_room) <> 'lobby' then
    raise exception 'Oda zaten başladı.';
  end if;
  if (select count(*) from do_harita_avcisi.room_players where room_id = v_room.id) < 2 then
    raise exception 'Başlatmak için en az 2 oyuncu gerekir.';
  end if;

  -- Her tur, odada en az sorulmuş yerlerden rastgele kurulur: havuz yettiği sürece hiçbir yer tekrar etmez; küçük
  -- ülkelerde (Almanya 16, Brezilya 27 bölüm) bir yer ancak hepsi sorulduktan sonra yeniden gelir, aynı turda iki kez gelmez.
  for v_round in 1..v_room.round_count loop
    insert into do_harita_avcisi.room_questions (room_id, round_no, position, location_id)
    select v_room.id, v_round, (row_number() over (order by random()) - 1)::smallint, location_id
    from (
      select pool.location_id
      from unnest(do_harita_avcisi.duel_pool(v_room.game_mode, v_room.variant)) as pool(location_id)
      left join do_harita_avcisi.room_questions asked on asked.room_id = v_room.id and asked.location_id = pool.location_id
      group by pool.location_id
      order by count(asked.position), random()
      limit c_questions
    ) as picked;
  end loop;

  update do_harita_avcisi.rooms set started_at = now(), ends_at = now() + make_interval(mins => v_room.duration_minutes)
  where id = v_room.id;
  return do_harita_avcisi.room_state(v_room.id);
end;
$$;

/*
 * Odadaki bir turu açar ve sorularını döndürür. Turlar sırayla oynanır, her tur bir kez başlatılabilir;
 * süre bitince yeni tur açılmaz (başlamış tur kendi 120 saniyesi içinde bitirilebilir).
 */
create or replace function do_harita_avcisi.start_room_round(p_code text, p_round integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_room do_harita_avcisi.rooms := do_harita_avcisi.room_by_code(p_code);
  v_round_id uuid;
  v_questions text[];
begin
  if not exists (select 1 from do_harita_avcisi.room_players where room_id = v_room.id and user_id = v_user_id) then
    raise exception 'Bu odanın oyuncusu değilsin.';
  end if;
  if do_harita_avcisi.room_status(v_room) <> 'playing' then
    raise exception 'Oda şu an oynanmıyor.';
  end if;
  if p_round < 1 or p_round > v_room.round_count then
    raise exception 'Geçersiz tur.';
  end if;
  if (select count(*) from do_harita_avcisi.game_rounds where room_id = v_room.id and user_id = v_user_id) <> p_round - 1 then
    raise exception 'Turlar sırayla ve birer kez oynanır.';
  end if;

  select array_agg(location_id order by position) into v_questions
  from do_harita_avcisi.room_questions
  where room_id = v_room.id and round_no = p_round;

  -- Sorular turla birlikte de saklanır: finish_round, soruları sunucuda seçilmemiş ülke paketi turunu kaydetmez.
  insert into do_harita_avcisi.game_rounds (user_id, game_mode, variant, room_id, room_round, questions)
  values (v_user_id, v_room.game_mode, v_room.variant, v_room.id, p_round, v_questions)
  returning id into v_round_id;

  return jsonb_build_object('round_id', v_round_id, 'questions', to_jsonb(v_questions));
end;
$$;

/* Oyuncu turu bilerek bırakır; tur hemen "yarım" sayılır ve artık bitirilemez. */
create or replace function do_harita_avcisi.abandon_round(p_round_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update do_harita_avcisi.game_rounds set finished_at = now()
  where id = p_round_id and user_id = auth.uid() and finished_at is null;
$$;

/*
 * Ana ekrandaki tek kod alanı için: kod bir düelloya mı ('duel') odaya mı ('room') ait; yoksa null. İki kod türü aynı
 * alfabeden ve ayrı tablolardadır, çakışırsa bitmemiş olan, ikisi de bitmemişse düello seçilir. Yalnızca türü söyler;
 * katılmak için giriş ve düellonun / odanın kendi denetimleri gerekir.
 */
create or replace function do_harita_avcisi.code_kind(p_code text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  with
    duel as (select status <> 'finished' as is_open from do_harita_avcisi.duels where code = upper(trim(p_code))),
    room as (select do_harita_avcisi.room_status(r) <> 'finished' as is_open from do_harita_avcisi.rooms r where r.code = upper(trim(p_code)))
  select case
    when exists (select 1 from duel where is_open) then 'duel'
    when exists (select 1 from room where is_open) then 'room'
    when exists (select 1 from duel) then 'duel'
    when exists (select 1 from room) then 'room'
  end;
$$;

revoke all on function do_harita_avcisi.room_status(do_harita_avcisi.rooms) from public, anon, authenticated;
revoke all on function do_harita_avcisi.room_state(uuid, text) from public, anon, authenticated;
revoke all on function do_harita_avcisi.room_by_code(text, boolean) from public, anon, authenticated;
revoke all on function do_harita_avcisi.create_room(text, text, text, integer, integer, integer) from public, anon;
revoke all on function do_harita_avcisi.join_room(text) from public, anon;
revoke all on function do_harita_avcisi.get_room(text) from public, anon;
revoke all on function do_harita_avcisi.start_room(text) from public, anon;
revoke all on function do_harita_avcisi.start_room_round(text, integer) from public, anon;
grant execute on function do_harita_avcisi.create_room(text, text, text, integer, integer, integer) to authenticated;
grant execute on function do_harita_avcisi.join_room(text) to authenticated;
grant execute on function do_harita_avcisi.get_room(text) to authenticated;
grant execute on function do_harita_avcisi.start_room(text) to authenticated;
grant execute on function do_harita_avcisi.start_room_round(text, integer) to authenticated;
revoke all on function do_harita_avcisi.code_kind(text) from public;
grant execute on function do_harita_avcisi.code_kind(text) to anon, authenticated;
revoke all on function do_harita_avcisi.abandon_round(uuid) from public, anon;
grant execute on function do_harita_avcisi.abandon_round(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Profil: oyuncunun kendi istatistikleri. Yalnızca oyuncunun kendisi görür (auth.uid()); kişisel cevaplar tarayıcıya
-- kapalı olduğu için sahibinin yetkisiyle çalışan tek bir fonksiyon toplar ve döndürür.

create index if not exists round_answers_user_id_idx on do_harita_avcisi.round_answers (user_id);

/*
 * Profil sayfasının verisi (app/profil): hesap türü, ilk oyun, tur özeti (tur, doğru, cevap, en uzun seri, oynanan
 * gün), her modda en iyi sonuç, son 10 tur, düello sayıları ve son 100 düello.
 * Girişsiz oyuncunun turları ve antrenman kaydedilmediği için yer almaz; oda turları dahildir.
 */
create or replace function do_harita_avcisi.my_profile()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Profil için giriş gerekir.';
  end if;

  return jsonb_build_object(
    'is_guest', coalesce((select is_anonymous from auth.users where id = v_user_id), false),
    'first_played_at', (select min(created_at) from do_harita_avcisi.game_results where user_id = v_user_id),
    'summary', (
      select jsonb_build_object(
        'rounds', (select count(*) from do_harita_avcisi.game_results where user_id = v_user_id),
        'answered', count(*),
        'correct', count(*) filter (where is_correct),
        'best_streak', coalesce((select max(best_streak) from do_harita_avcisi.game_results where user_id = v_user_id), 0),
        'play_days', (
          select count(distinct (created_at at time zone 'Europe/Istanbul')::date)
          from do_harita_avcisi.game_results
          where user_id = v_user_id
        )
      )
      from do_harita_avcisi.round_answers
      where user_id = v_user_id
    ),
    -- Her sıralamada oyuncunun en iyi sonucu (puan, süre, en uzun seri sırasıyla). Genel sıralama kalktığı için sıra yok.
    'boards', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'game_mode', mine.game_mode,
          'variant', mine.variant,
          'score', mine.score,
          'duration_ms', mine.duration_ms
        )
      )
      from do_harita_avcisi.leaderboard mine
      where mine.user_id = v_user_id
    ), '[]'::jsonb),
    'recent', coalesce((
      select jsonb_agg(recent order by recent.created_at desc)
      from (
        select game_mode, variant, score, duration_ms, created_at, room_id is not null as in_room
        from do_harita_avcisi.game_results
        where user_id = v_user_id
        order by created_at desc
        limit 10
      ) as recent
    ), '[]'::jsonb),
    'duels', (
      select jsonb_build_object(
        'played', count(*),
        'wins', count(*) filter (where winner_id = v_user_id),
        'losses', count(*) filter (where winner_id is not null and winner_id <> v_user_id),
        'draws', count(*) filter (where winner_id is null)
      )
      from do_harita_avcisi.duels
      where status = 'finished' and (host_id = v_user_id or guest_id = v_user_id)
    ),
    -- Son 100 düello, yeniden eskiye: rakip, mod, kural, skor ve sonuç (profilde galibiyet / beraberlik / mağlubiyet
    -- kartına dokununca listelenir).
    'duel_history', coalesce((
      select jsonb_agg(history order by history.finished_at desc)
      from (
        select
          case when host_id = v_user_id then guest_name else host_name end as opponent_name,
          case when host_id = v_user_id then guest_avatar else host_avatar end as opponent_avatar,
          game_mode,
          variant,
          rule,
          case when host_id = v_user_id then host_score else guest_score end as my_score,
          case when host_id = v_user_id then guest_score else host_score end as opponent_score,
          case when winner_id is null then 'draw' when winner_id = v_user_id then 'win' else 'loss' end as result,
          finish_reason,
          coalesce(finished_at, created_at) as finished_at
        from do_harita_avcisi.duels
        where status = 'finished' and (host_id = v_user_id or guest_id = v_user_id)
        order by coalesce(finished_at, created_at) desc
        limit 100
      ) as history
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function do_harita_avcisi.my_profile() from public, anon;
grant execute on function do_harita_avcisi.my_profile() to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Rozetler: oyuncunun kazandığı başarılar. Mevcut veriden (yarış sonuçları, cevaplar, düellolar, günlük meydan okumalar)
-- hesaplanır; kazanılan rozet bu tabloya yazılır ve bir daha kaybolmaz (ör. sıralamada geçilse de "Kürsü" kalır). Adları
-- ve açıklamaları istemcidedir (lib/badges.ts).

create table if not exists do_harita_avcisi.player_badges (
  user_id uuid not null references auth.users(id) on delete cascade,
  badge_id text not null,
  earned_at timestamptz not null default now(),
  primary key (user_id, badge_id)
);

alter table do_harita_avcisi.player_badges enable row level security;
revoke all on do_harita_avcisi.player_badges from anon, authenticated;

/*
 * Oyuncunun rozetleri: her rozetin ilerlemesi ve hedefi; hedefe ulaşılan ama henüz verilmemiş rozetleri verir. Dönen
 * listede kazanılanların tarihi ve bu çağrıda yeni verilenler (is_new) işaretlidir; sonuç ekranı yeni rozeti kutlar.
 * Geçmişte hak edilmiş rozetler de ilk çağrıda verilir.
 */
create or replace function do_harita_avcisi.my_badges()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_badges jsonb;
begin
  if v_user_id is null then
    raise exception 'Rozetler için giriş gerekir.';
  end if;

  with
    daily_days as (
      select distinct daily_day as day from do_harita_avcisi.game_results where user_id = v_user_id and daily_day is not null
    ),
    -- En uzun gün serisi: ardışık günler aynı gruba düşer (gün - sıra numarası sabittir).
    best_streak as (
      select coalesce(max(length), 0)::integer as value
      from (select count(*) as length from (select day, day - (row_number() over (order by day))::integer as run from daily_days) as numbered group by run) as runs
    ),
    best_scores as (
      -- Şimşek yalnızca günün meydan okumasında sayılır: serbest turda her cevaptan sonra beklenmediği için süreler karşılaştırılamaz.
      select game_mode, variant, max(score)::integer as score, bool_or(score = 10 and duration_ms < 45000 and daily_day is not null) as lightning
      from do_harita_avcisi.game_results
      where user_id = v_user_id
      group by game_mode, variant
    ),
    correct_places as (
      select game_mode, count(distinct location_id)::integer as places
      from do_harita_avcisi.round_answers
      where user_id = v_user_id and is_correct
      group by game_mode
    ),
    -- Günün meydan okumalarındaki en iyi sıra (bugüne kadarki bütün günler ve modlar); sıralamayla aynı ölçüt (puan, süre, en
    -- uzun seri). O gün o modu en az 3 oyuncu bitirmediyse sayılmaz: tek başına oynanan günde birinci olmak bir başarı değil.
    -- 0: günlük sıralamada böyle bir sıra yok. Genel (tüm zamanlar) sıralama kalktığı için rozetler artık günlüğe bağlı.
    best_rank as (
      select coalesce(min(1 + (
        select count(*) from do_harita_avcisi.game_results other
        where other.daily_day = mine.daily_day and other.game_mode = mine.game_mode and other.variant = mine.variant
          and other.user_id <> v_user_id
          and (other.score, -other.duration_ms, other.best_streak) > (mine.score, -mine.duration_ms, mine.best_streak)
      )), 0)::integer as value
      from do_harita_avcisi.game_results mine
      where mine.user_id = v_user_id and mine.daily_day is not null
        and (
          select count(*) from do_harita_avcisi.game_results other
          where other.daily_day = mine.daily_day and other.game_mode = mine.game_mode and other.variant = mine.variant
        ) >= 3
    ),
    duel_wins as (
      select count(*)::integer as value from do_harita_avcisi.duels where status = 'finished' and winner_id = v_user_id
    ),
    computed (badge_id, progress, goal) as (
      values
        ('streak_3', (select value from best_streak), 3),
        ('streak_7', (select value from best_streak), 7),
        ('streak_30', (select value from best_streak), 30),
        ('daily_first', (select count(*)::integer from daily_days), 1),
        ('daily_full', (
          select count(*)::integer from (
            select daily_day from do_harita_avcisi.game_results
            where user_id = v_user_id and daily_day is not null
            group by daily_day
            having count(distinct (game_mode, variant)) >= 5
          ) as full_days
        ), 1),
        ('perfect_turkey', coalesce((select score from best_scores where game_mode = 'turkey' and variant = 'normal'), 0), 10),
        ('perfect_plates', coalesce((select score from best_scores where game_mode = 'turkey' and variant = 'plates'), 0), 10),
        ('perfect_world', coalesce((select score from best_scores where game_mode = 'world' and variant = 'hard'), 0), 10),
        ('perfect_flags', coalesce((select score from best_scores where game_mode = 'world' and variant = 'flags'), 0), 10),
        ('perfect_capitals', coalesce((select score from best_scores where game_mode = 'world' and variant = 'capitals'), 0), 10),
        ('lightning', (select count(*)::integer from best_scores where lightning), 1),
        ('provinces_81', coalesce((select places from correct_places where game_mode = 'turkey'), 0), 81),
        ('countries_100', coalesce((select places from correct_places where game_mode = 'world'), 0), 100),
        ('duel_first_win', (select value from duel_wins), 1),
        ('duel_10_wins', (select value from duel_wins), 10),
        -- Sıra rozetlerinde ilerleme "ulaşıldı mı" (1/0).
        ('podium', (select case when value between 1 and 3 then 1 else 0 end from best_rank), 1),
        ('summit', (select case when value = 1 then 1 else 0 end from best_rank), 1)
    ),
    -- Hedefe ulaşılan rozetler verilir; bu sorgunun okuduğu tablo eklenenleri henüz görmez, yeniler ayrıca işaretlenir.
    inserted as (
      insert into do_harita_avcisi.player_badges (user_id, badge_id)
      select v_user_id, badge_id from computed where progress >= goal
      on conflict do nothing
      returning badge_id, earned_at
    )
  select jsonb_agg(
    jsonb_build_object(
      'id', computed.badge_id,
      'progress', least(computed.progress, computed.goal),
      'goal', computed.goal,
      'earned_at', coalesce(earned.earned_at, fresh.earned_at),
      'is_new', fresh.badge_id is not null
    )
    order by computed.badge_id
  )
  into v_badges
  from computed
  left join do_harita_avcisi.player_badges as earned on earned.user_id = v_user_id and earned.badge_id = computed.badge_id
  left join inserted as fresh on fresh.badge_id = computed.badge_id;

  return v_badges;
end;
$$;

revoke all on function do_harita_avcisi.my_badges() from public, anon;
grant execute on function do_harita_avcisi.my_badges() to authenticated;

/*
 * Oyuncunun bir moddaki zayıf yerleri: en çok yanlış yaptığı yerler, kötüden iyiye. Yalnızca oyuncunun kendi cevapları
 * okunur (round_answers tarayıcıya kapalıdır; bu fonksiyon yalnızca auth.uid() satırlarını toplar). Sıralama,
 * herkesin "en çok yanlış yapılanlar" listesiyle aynı ölçüyü kullanır: yanlış oranının güvenilir alt sınırı (Wilson,
 * %95). Bir kez sorulup bir kez yanlış bilinen yer, çok sorulup çoğunda yanlış bilinen yerin önüne geçmez.
 *
 * Eski cevaplar daha az sayılır: son 30 gündeki cevap tam, daha eskisi yarım ağırlıkla sayılır. Oyuncu bir yeri
 * öğrendikçe oranı düşer ve liste yeni yanlışlara döner. Hiç yanlışı olmayan yer listeye girmez. p_limit kadar yer döner
 * (en çok 50). Her yer için: location_id, asked, wrong, en çok neyle karıştırıldığı (most_confused_with) ve son cevap tarihi.
 */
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
    or (p_game_mode in ('us', 'fr', 'br') and p_variant in ('normal', 'codes', 'capitals'))
    or (p_game_mode = 'it' and p_variant in ('normal', 'codes'))
    or (p_game_mode in ('de', 'mx', 'jp') and p_variant in ('normal', 'capitals'))
    or (p_game_mode = 'es' and p_variant = 'normal')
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

revoke all on function do_harita_avcisi.my_weak_spots(text, text, integer) from public, anon;
grant execute on function do_harita_avcisi.my_weak_spots(text, text, integer) to authenticated;

-- Hesap silme: App Store ve Google Play, oyuncunun hesabını uygulamanın içinden silebilmesini şart koşar.
-- Yalnızca oturumdaki kullanıcı kendi hesabını silebilir. auth.users satırı silinince skorları, turları,
-- cevapları, düelloları, kurduğu ve katıldığı odalar "on delete cascade" ile birlikte gider; oturumları da
-- Supabase Auth'ta kapanır.
create or replace function do_harita_avcisi.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Hesabı silmek için giriş gerekir.';
  end if;

  delete from auth.users where id = v_user_id;
end;
$$;

revoke all on function do_harita_avcisi.delete_my_account() from public, anon;
grant execute on function do_harita_avcisi.delete_my_account() to authenticated;

-- ============================================================================================
-- Ölçüm: uygulamanın nasıl kullanıldığı anonim olarak sayılır (docs/OLCUM.md).
--
-- Oyuncu hesabına bağlanmaz: her cihaz ilk açılışta rastgele bir kimlik (cihaz_id) üretir, her oturum da kendi
-- kimliğini (oturum_id). Hesap kimliği, ad, düello/oda kodu ve cevaplanan yerler yazılmaz. Tarayıcı bu tablolara
-- yalnızca olaylari_ekle ile yazabilir, hiçbir satırı okuyamaz; sayılara SQL Editor'den bakılır
-- (supabase/olcum-analiz.sql).
--
-- Ham olaylar 90 gün saklanır. Her gece olcum_gece() son üç günü olay_gunluk'a özetler ve eski olayları siler;
-- cihazlar ve cihaz_gun küçük kalır ve kalıcıdır (geri dönüş oranları ve kohortlar bunlardan hesaplanır).
-- ============================================================================================

create table if not exists do_harita_avcisi.olaylar (
  id bigint generated always as identity primary key,
  cihaz_id uuid not null,
  oturum_id uuid not null,
  -- lib/olcum-olaylar.ts'teki OLAYLAR ile aynı liste (tests/olcum.test.ts denetler).
  olay text not null check (olay in (
    'uygulama_acildi', 'tur_basladi', 'tur_bitti', 'tur_birakildi', 'bulmaca_basladi', 'bulmaca_bitti',
    'duello_kuruldu', 'duello_katildi', 'duello_bitti', 'oda_kuruldu', 'oda_katildi', 'paylasildi', 'giris_yapildi'
  )),
  ozellikler jsonb not null default '{}' check (jsonb_typeof(ozellikler) = 'object' and pg_column_size(ozellikler) <= 1024),
  platform text not null check (platform in ('ios', 'android', 'web')),
  cihaz_tipi text not null check (cihaz_tipi in ('telefon', 'tablet', 'masaustu')),
  surum text not null check (char_length(surum) between 1 and 20),
  -- lib/i18n'deki LOCALES ile aynı liste.
  dil text not null check (dil in ('tr', 'en', 'de', 'fr', 'it', 'es', 'pt', 'ja')),
  -- Geliştiricinin kendi denemeleri; özete ve analize girmez.
  gelistirici boolean not null default false,
  -- Olayın cihazdaki zamanı (cihazda bekleyip sonra gönderilen olay da kendi zamanını taşır) ve sunucuya varışı.
  zaman timestamptz not null,
  alindi timestamptz not null default now(),
  -- Türkiye saatiyle olayın günü.
  gun date not null
);

create index if not exists olaylar_gun_olay_idx on do_harita_avcisi.olaylar (gun, olay);
create index if not exists olaylar_cihaz_idx on do_harita_avcisi.olaylar (cihaz_id, zaman);

-- Her cihaz bir kez: ilk ve son görüldüğü gün. Kohortlar ilk_gun'e göre kurulur.
create table if not exists do_harita_avcisi.cihazlar (
  cihaz_id uuid primary key,
  ilk_gun date not null,
  son_gun date not null,
  ilk_platform text not null,
  ilk_surum text not null,
  gelistirici boolean not null default false
);

-- Cihazın etkin olduğu her gün: günlük / haftalık / aylık etkin cihaz ve geri dönüş buradan sayılır.
create table if not exists do_harita_avcisi.cihaz_gun (
  cihaz_id uuid not null,
  gun date not null,
  platform text not null,
  oturum_sayisi integer not null default 0,
  olay_sayisi integer not null default 0,
  primary key (cihaz_id, gun)
);

create index if not exists cihaz_gun_gun_idx on do_harita_avcisi.cihaz_gun (gun);

-- Gece özeti; ham olaylar silindikten sonra da kalır. Geliştirici cihazları sayılmaz.
create table if not exists do_harita_avcisi.olay_gunluk (
  gun date not null,
  olay text not null,
  -- Olayın en önemli özelliği: tur olaylarında "oyna/turkiye/ad/harita" gibi, paylaşımda "sonuc" gibi (olcum_ayrinti).
  ayrinti text not null default '',
  platform text not null,
  surum text not null,
  olay_sayisi integer not null,
  cihaz_sayisi integer not null,
  oturum_sayisi integer not null,
  primary key (gun, olay, ayrinti, platform, surum)
);

alter table do_harita_avcisi.olaylar enable row level security;
alter table do_harita_avcisi.cihazlar enable row level security;
alter table do_harita_avcisi.cihaz_gun enable row level security;
alter table do_harita_avcisi.olay_gunluk enable row level security;
revoke all on do_harita_avcisi.olaylar, do_harita_avcisi.cihazlar, do_harita_avcisi.cihaz_gun, do_harita_avcisi.olay_gunluk
  from anon, authenticated;

-- Cihaz saati sunucudan 48 saatten fazla saparsa (yanlış ayarlı saat) sunucu saati kullanılır.
create or replace function do_harita_avcisi.olcum_zaman(p_zaman timestamptz)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select case when p_zaman is null or abs(extract(epoch from (p_zaman - now()))) > 172800 then now() else p_zaman end;
$$;

-- Bir cihazın bir günde gönderebileceği en fazla olay; döngüye giren bir istemci tabloyu doldurmasın.
create or replace function do_harita_avcisi.olcum_gunluk_sinir()
returns integer
language sql
immutable
as $$ select 1000 $$;

-- Gelen olay dizisini satırlara açar; zaman ve gün sunucuda düzeltilir.
create or replace function do_harita_avcisi.olcum_girdi(p_olaylar jsonb)
returns table (
  cihaz_id uuid, oturum_id uuid, olay text, ozellikler jsonb, platform text, cihaz_tipi text, surum text, dil text,
  gelistirici boolean, zaman timestamptz, gun date
)
language sql
stable
set search_path = ''
as $$
  select
    r.cihaz_id, r.oturum_id, r.olay, coalesce(r.ozellikler, '{}'), r.platform, r.cihaz_tipi, r.surum, r.dil,
    coalesce(r.gelistirici, false), z.zaman, (z.zaman at time zone 'Europe/Istanbul')::date
  from jsonb_to_recordset(p_olaylar) as r(
    cihaz_id uuid, oturum_id uuid, olay text, ozellikler jsonb, platform text, cihaz_tipi text, surum text, dil text,
    gelistirici boolean, zaman timestamptz
  )
  cross join lateral (select do_harita_avcisi.olcum_zaman(r.zaman) as zaman) as z;
$$;

-- Cihazda biriken olayları toplu ekler (1–50). Eklenen olay sayısını döndürür. Bir olay geçersizse bütün çağrı
-- reddedilir; istemci o partiyi atar (lib/olcum.ts).
create or replace function do_harita_avcisi.olaylari_ekle(p_olaylar jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_eklenen integer;
begin
  if jsonb_typeof(p_olaylar) is distinct from 'array' or jsonb_array_length(p_olaylar) not between 1 and 50 then
    raise exception 'Olaylar 1 ile 50 arasında bir dizi olmalı.';
  end if;

  if exists (
    select 1
    from (select g.cihaz_id, g.gun, count(*) as adet from do_harita_avcisi.olcum_girdi(p_olaylar) as g group by g.cihaz_id, g.gun) as yeni
    left join do_harita_avcisi.cihaz_gun as cg on cg.cihaz_id = yeni.cihaz_id and cg.gun = yeni.gun
    where coalesce(cg.olay_sayisi, 0) + yeni.adet > do_harita_avcisi.olcum_gunluk_sinir()
  ) then
    raise exception 'Günlük olay sınırı aşıldı.';
  end if;

  with eklenen as (
    insert into do_harita_avcisi.olaylar (cihaz_id, oturum_id, olay, ozellikler, platform, cihaz_tipi, surum, dil, gelistirici, zaman, gun)
    select g.cihaz_id, g.oturum_id, g.olay, g.ozellikler, g.platform, g.cihaz_tipi, g.surum, g.dil, g.gelistirici, g.zaman, g.gun
    from do_harita_avcisi.olcum_girdi(p_olaylar) as g
    returning cihaz_id, olay, platform, surum, gelistirici, gun
  ),
  cihaz as (
    insert into do_harita_avcisi.cihazlar (cihaz_id, ilk_gun, son_gun, ilk_platform, ilk_surum, gelistirici)
    select e.cihaz_id, min(e.gun), max(e.gun), min(e.platform), min(e.surum), bool_or(e.gelistirici)
    from eklenen as e
    group by e.cihaz_id
    on conflict (cihaz_id) do update set
      ilk_gun = least(do_harita_avcisi.cihazlar.ilk_gun, excluded.ilk_gun),
      son_gun = greatest(do_harita_avcisi.cihazlar.son_gun, excluded.son_gun),
      gelistirici = do_harita_avcisi.cihazlar.gelistirici or excluded.gelistirici
    returning 1
  ),
  gunler as (
    insert into do_harita_avcisi.cihaz_gun (cihaz_id, gun, platform, oturum_sayisi, olay_sayisi)
    select e.cihaz_id, e.gun, min(e.platform), count(*) filter (where e.olay = 'uygulama_acildi'), count(*)
    from eklenen as e
    group by e.cihaz_id, e.gun
    on conflict (cihaz_id, gun) do update set
      oturum_sayisi = do_harita_avcisi.cihaz_gun.oturum_sayisi + excluded.oturum_sayisi,
      olay_sayisi = do_harita_avcisi.cihaz_gun.olay_sayisi + excluded.olay_sayisi
    returning 1
  )
  select count(*) into v_eklenen from eklenen;

  return v_eklenen;
end;
$$;

-- Özette olayın hangi özelliğe göre ayrılacağı.
create or replace function do_harita_avcisi.olcum_ayrinti(p_olay text, p_ozellikler jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(case
    when p_olay in ('tur_basladi', 'tur_bitti', 'tur_birakildi') then
      concat_ws('/', p_ozellikler ->> 'tur', p_ozellikler ->> 'harita', p_ozellikler ->> 'gosterim', p_ozellikler ->> 'bicim')
    when p_olay in ('bulmaca_basladi', 'bulmaca_bitti') then p_ozellikler ->> 'tur'
    when p_olay like 'duello\_%' or p_olay like 'oda\_%' then concat_ws('/', p_ozellikler ->> 'harita', p_ozellikler ->> 'gosterim')
    when p_olay = 'paylasildi' then p_ozellikler ->> 'nereden'
    when p_olay = 'giris_yapildi' then p_ozellikler ->> 'yontem'
    when p_olay = 'uygulama_acildi' then p_ozellikler ->> 'giris'
  end, '');
$$;

-- Gece işi: son üç gün yeniden özetlenir (geç gelen, cihazda bekleyip ertesi gün gönderilen olaylar da girsin),
-- 90 günden eski ham olaylar silinir. pg_cron her gece 00:00 UTC'de (03:00 Türkiye) çalıştırır.
create or replace function do_harita_avcisi.olcum_gece()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_bugun date := (now() at time zone 'Europe/Istanbul')::date;
begin
  delete from do_harita_avcisi.olay_gunluk where gun between v_bugun - 3 and v_bugun - 1;

  insert into do_harita_avcisi.olay_gunluk (gun, olay, ayrinti, platform, surum, olay_sayisi, cihaz_sayisi, oturum_sayisi)
  select gun, olay, do_harita_avcisi.olcum_ayrinti(olay, ozellikler), platform, surum,
    count(*), count(distinct cihaz_id), count(distinct oturum_id)
  from do_harita_avcisi.olaylar
  where gun between v_bugun - 3 and v_bugun - 1 and not gelistirici
  group by 1, 2, 3, 4, 5;

  delete from do_harita_avcisi.olaylar where gun < v_bugun - 90;
end;
$$;

revoke all on function do_harita_avcisi.olcum_zaman(timestamptz) from public, anon, authenticated;
revoke all on function do_harita_avcisi.olcum_gunluk_sinir() from public, anon, authenticated;
revoke all on function do_harita_avcisi.olcum_girdi(jsonb) from public, anon, authenticated;
revoke all on function do_harita_avcisi.olcum_ayrinti(text, jsonb) from public, anon, authenticated;
revoke all on function do_harita_avcisi.olcum_gece() from public, anon, authenticated;
revoke all on function do_harita_avcisi.olaylari_ekle(jsonb) from public;
grant execute on function do_harita_avcisi.olaylari_ekle(jsonb) to anon, authenticated;

-- Gece işi yalnızca pg_cron açıksa kurulur (Dashboard → Database → Extensions → pg_cron). Aynı adla yeniden
-- çalıştırmak işi günceller.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('harita-avcisi-olcum-gece', '0 0 * * *', 'select do_harita_avcisi.olcum_gece()');
  end if;
end;
$$;

-- Sunucu tarafı (service_role) RLS'ye takılmaz ama tablo yetkisine yine de ihtiyaç duyar.
grant all on all tables in schema do_harita_avcisi to service_role;
grant all on all sequences in schema do_harita_avcisi to service_role;
grant execute on all functions in schema do_harita_avcisi to service_role;

notify pgrst, 'reload schema';
