-- Ölçüm sorguları (docs/OLCUM.md). Supabase Dashboard → SQL Editor'de istediğin sorguyu seçip çalıştır.
-- Hiçbiri veri değiştirmez. Geliştirici cihazları (Hakkında'da sürüme yedi dokunuş, ?gelistirici=1, yerel
-- geliştirme) her sorguda dışarıda bırakılır. Günler Türkiye saatiyle.
--
-- Kaynaklar:
--   olaylar      ham olaylar, son 90 gün                          (oturum, huni, mod ayrıntısı)
--   cihaz_gun    cihazın etkin olduğu her gün, kalıcı              (DAU/WAU/MAU, geri dönüş)
--   cihazlar     her cihazın ilk / son günü, kalıcı                (yeni cihaz, kohort)
--   olay_gunluk  gece özeti, kalıcı (90 günden eski dönemler için)


-- 1. Son 30 gün: günlük etkin cihaz, yeni cihaz, oturum ------------------------------------------------------------
select
  cg.gun,
  count(*) as etkin_cihaz,
  count(*) filter (where c.ilk_gun = cg.gun) as yeni_cihaz,
  sum(cg.oturum_sayisi) as oturum,
  round(sum(cg.oturum_sayisi)::numeric / nullif(count(*), 0), 2) as cihaz_basi_oturum
from do_harita_avcisi.cihaz_gun cg
join do_harita_avcisi.cihazlar c using (cihaz_id)
where not c.gelistirici and cg.gun >= (now() at time zone 'Europe/Istanbul')::date - 30
group by cg.gun
order by cg.gun desc;


-- 2. Bugün, son 7 gün, son 30 gün: kaç cihaz (DAU / WAU / MAU) ve platform dağılımı ------------------------------
select
  cg.platform,
  count(distinct cg.cihaz_id) filter (where cg.gun = (now() at time zone 'Europe/Istanbul')::date) as bugun,
  count(distinct cg.cihaz_id) filter (where cg.gun > (now() at time zone 'Europe/Istanbul')::date - 7) as son_7_gun,
  count(distinct cg.cihaz_id) filter (where cg.gun > (now() at time zone 'Europe/Istanbul')::date - 30) as son_30_gun
from do_harita_avcisi.cihaz_gun cg
join do_harita_avcisi.cihazlar c using (cihaz_id)
where not c.gelistirici
group by rollup (cg.platform)
order by cg.platform nulls last;


-- 3. Geri dönüş: ilk gelişinden 1, 7 ve 30 gün sonra yeniden açan cihazların oranı (haftalık kohortlar) ------------
-- Henüz o güne ulaşmamış kohortta oran boş kalır.
with kohort as (
  select c.cihaz_id, c.ilk_gun, date_trunc('week', c.ilk_gun)::date as hafta
  from do_harita_avcisi.cihazlar c
  where not c.gelistirici
)
select
  k.hafta,
  count(*) as yeni_cihaz,
  round(100.0 * count(*) filter (where exists (select 1 from do_harita_avcisi.cihaz_gun g where g.cihaz_id = k.cihaz_id and g.gun = k.ilk_gun + 1))
    / nullif(count(*) filter (where k.ilk_gun + 1 < (now() at time zone 'Europe/Istanbul')::date), 0), 1) as gun_1_yuzde,
  round(100.0 * count(*) filter (where exists (select 1 from do_harita_avcisi.cihaz_gun g where g.cihaz_id = k.cihaz_id and g.gun between k.ilk_gun + 7 and k.ilk_gun + 13))
    / nullif(count(*) filter (where k.ilk_gun + 13 < (now() at time zone 'Europe/Istanbul')::date), 0), 1) as hafta_2_yuzde,
  round(100.0 * count(*) filter (where exists (select 1 from do_harita_avcisi.cihaz_gun g where g.cihaz_id = k.cihaz_id and g.gun between k.ilk_gun + 28 and k.ilk_gun + 34))
    / nullif(count(*) filter (where k.ilk_gun + 34 < (now() at time zone 'Europe/Istanbul')::date), 0), 1) as hafta_5_yuzde
from kohort k
group by k.hafta
order by k.hafta desc;


-- 4. Oturum süresi ve oturumda kaç tur oynanıyor (son 30 gün) ----------------------------------------------------
-- Süre: oturumun ilk ve son olayı arası (tek olaylı oturum 0 dakika).
with oturum as (
  select
    oturum_id,
    min(platform) as platform,
    extract(epoch from max(zaman) - min(zaman)) / 60 as dakika,
    count(*) filter (where olay = 'tur_bitti') as biten_tur
  from do_harita_avcisi.olaylar
  where not gelistirici and gun >= (now() at time zone 'Europe/Istanbul')::date - 30
  group by oturum_id
)
select
  platform,
  count(*) as oturum,
  round(avg(dakika)::numeric, 1) as ort_dakika,
  round((percentile_cont(0.5) within group (order by dakika))::numeric, 1) as medyan_dakika,
  round(avg(biten_tur)::numeric, 2) as ort_biten_tur,
  round(100.0 * count(*) filter (where biten_tur = 0) / count(*), 1) as tur_bitirmeyen_yuzde
from oturum
group by rollup (platform)
order by platform nulls last;


-- 5. Hangi oyun ve mod oynanıyor; başlayan turun ne kadarı bitiyor (son 30 gün) ----------------------------------
select
  ozellikler ->> 'tur' as tur,
  ozellikler ->> 'harita' as harita,
  ozellikler ->> 'gosterim' as gosterim,
  ozellikler ->> 'bicim' as bicim,
  count(*) filter (where olay = 'tur_basladi') as basladi,
  count(*) filter (where olay = 'tur_bitti') as bitti,
  count(*) filter (where olay = 'tur_birakildi') as birakildi,
  round(100.0 * count(*) filter (where olay = 'tur_bitti') / nullif(count(*) filter (where olay = 'tur_basladi'), 0), 1) as bitirme_yuzde,
  round(avg((ozellikler ->> 'dogru')::int) filter (where olay = 'tur_bitti' and ozellikler ->> 'tur' <> 'antrenman'), 2) as ort_dogru,
  count(distinct cihaz_id) as cihaz
from do_harita_avcisi.olaylar
where not gelistirici and gun >= (now() at time zone 'Europe/Istanbul')::date - 30 and olay in ('tur_basladi', 'tur_bitti', 'tur_birakildi')
group by 1, 2, 3, 4
order by basladi desc;


-- 6. Özellik kullanımı: her olay kaç kez, kaç cihazda (son 30 gün) -----------------------------------------------
select
  olay,
  do_harita_avcisi.olcum_ayrinti(olay, ozellikler) as ayrinti,
  count(*) as adet,
  count(distinct cihaz_id) as cihaz,
  count(distinct oturum_id) as oturum
from do_harita_avcisi.olaylar
where not gelistirici and gun >= (now() at time zone 'Europe/Istanbul')::date - 30
group by 1, 2
order by 1, 3 desc;


-- 7. Giriş durumu: oturumlar girişsiz mi, misafir mi, hesapla mı açılıyor (son 30 gün) ---------------------------
select
  ozellikler ->> 'giris' as giris,
  count(*) as oturum,
  count(distinct cihaz_id) as cihaz,
  round(100.0 * count(*) / sum(count(*)) over (), 1) as oturum_yuzde
from do_harita_avcisi.olaylar
where not gelistirici and gun >= (now() at time zone 'Europe/Istanbul')::date - 30 and olay = 'uygulama_acildi'
group by 1
order by 2 desc;


-- 8. Sürüm dağılımı: son 7 günde hangi sürümle açılıyor --------------------------------------------------------
select platform, surum, count(distinct cihaz_id) as cihaz
from do_harita_avcisi.olaylar
where not gelistirici and gun > (now() at time zone 'Europe/Istanbul')::date - 7
group by 1, 2
order by 1, 3 desc;


-- 9. Uzun dönem (90 günden eskisi dahil): haftalık toplamlar gece özetinden ---------------------------------------
-- Not: cihaz_sayisi günlük sayıların toplamıdır, haftalık tekil cihaz değildir (o, 1. ve 2. sorgudadır).
select
  date_trunc('week', gun)::date as hafta,
  sum(olay_sayisi) filter (where olay = 'uygulama_acildi') as oturum,
  sum(olay_sayisi) filter (where olay = 'tur_bitti') as biten_tur,
  sum(olay_sayisi) filter (where olay = 'paylasildi') as paylasim,
  sum(olay_sayisi) filter (where olay like 'duello\_%' and olay <> 'duello_bitti') as duello_kurma_katilma
from do_harita_avcisi.olay_gunluk
group by 1
order by 1 desc;


-- 10. Sağlık: gece işi çalışıyor mu, tablolar ne kadar yer tutuyor ------------------------------------------------
select jobname, schedule, active from cron.job where jobname = 'harita-avcisi-olcum-gece';
select status, start_time, return_message from cron.job_run_details
where jobid = (select jobid from cron.job where jobname = 'harita-avcisi-olcum-gece')
order by start_time desc limit 5;
select relname as tablo, pg_size_pretty(pg_total_relation_size(c.oid)) as boyut, c.reltuples::bigint as yaklasik_satir
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'do_harita_avcisi' and relname in ('olaylar', 'cihazlar', 'cihaz_gun', 'olay_gunluk');
