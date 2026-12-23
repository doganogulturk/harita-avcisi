-- Bir kez çalıştırılır (Supabase → SQL Editor): düello ve oda sekiz ülkenin haritasını da kabul eder.
-- Siteden ÖNCE çalıştırın; yeni site eski sunucuda ülke haritasıyla düello ya da oda kuramaz. Eski siteye ve uygulamalara
-- etkisi yoktur: Türkiye ve Dünya düelloları, odaları ve süren turlar olduğu gibi çalışır.
-- İçeriği supabase/schema.sql'den alınmıştır; canlıda çalıştırıldıktan sonra bu dosya silinebilir.
begin;

-- Tablo bir oyuncunun turunu beklerken kilitli kalmasın; süre dolarsa hiçbir şey değişmez, yeniden çalıştırılır.
set local lock_timeout = '5s';

-- Düello ve oda tabloları ülke paketlerini ve kodlar türünü de kabul eder. Eski denetimler adları ne olursa olsun bulunup
-- yenisiyle değiştirilir.
do $$
declare
  v_table text;
  v_constraint text;
begin
  foreach v_table in array array['duels', 'rooms'] loop
    for v_constraint in
      select conname from pg_constraint
      where conrelid = ('do_harita_avcisi.' || v_table)::regclass and contype = 'c'
        and (pg_get_constraintdef(oid) like '%game_mode%' or pg_get_constraintdef(oid) like '%variant%')
    loop
      execute format('alter table do_harita_avcisi.%I drop constraint %I', v_table, v_constraint);
    end loop;
    execute format(
      'alter table do_harita_avcisi.%I add constraint %I check (game_mode in (''turkey'', ''world'', ''us'', ''fr'', ''de'', ''it'', ''es'', ''mx'', ''jp'', ''br''))',
      v_table, v_table || '_game_mode_check'
    );
    execute format(
      'alter table do_harita_avcisi.%I add constraint %I check (variant in (''normal'', ''hard'', ''flags'', ''plates'', ''capitals'', ''codes''))',
      v_table, v_table || '_variant_check'
    );
  end loop;
end;
$$;

-- Düello ve odada seçilebilen haritalar ve türler.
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

-- Küçük ülkelerde (Almanya 16, Brezilya 27 bölüm) sorular bitince yerler yeniden sorulur, aynı turda tekrar etmez.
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

-- Turun soruları turla birlikte saklanır; yoksa ülke haritasının sonucu kaydedilmez.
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

commit;
