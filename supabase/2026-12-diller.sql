-- Tek seferlik geçiş: arayüz dilleri (docs/ULKELER.md). Supabase SQL Editor'da bir kez çalıştırın. Kalıcı tanım
-- supabase/schema.sql'dedir; işi bitince bu dosya silinir. Mevcut verilere dokunmaz.
--
-- Kullanım ölçümünün olay tablosu (olaylar) yalnız 'tr' ve 'en' dilini kabul ediyordu; uygulama altı dil daha
-- konuşacak (de, fr, it, es, pt, ja). Kısıt genişlemezse bu dillerdeki cihazların olay partileri reddedilir.
-- Yeni sürüm yayına çıkmadan önce çalıştırılmalı; eski sürümü etkilemez.

begin;

do $$
declare
  v_constraint text;
begin
  for v_constraint in
    select conname from pg_constraint
    where conrelid = 'do_harita_avcisi.olaylar'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%dil%'
  loop
    execute format('alter table do_harita_avcisi.olaylar drop constraint %I', v_constraint);
  end loop;
end;
$$;

alter table do_harita_avcisi.olaylar
  add constraint olaylar_dil_check check (dil in ('tr', 'en', 'de', 'fr', 'it', 'es', 'pt', 'ja'));

commit;
