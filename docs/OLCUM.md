# Ölçüm (kullanım istatistikleri)

Durum: **web'de yayında** (28 Kasım 2026); iOS ve Android 1.7.0 29 Kasım 2026'da incelemeye gönderildi. Ayrı bir pano yok; sayılara
Supabase SQL Editor'den bakılır (`supabase/olcum-analiz.sql`).

Harita Avcısı'nın kaç cihazda, ne sıklıkla ve nasıl oynandığını uygulamanın içinden ölçer. Öncesinde yalnızca web'de
sayfa sayıları (Vercel Web Analytics) ve giriş yapmış oyuncuların kayıtlı turları vardı; girişsiz oyuncu, antrenman,
komşuluk turu ve uygulamanın açılışı hiç görünmüyordu.

## Cevaplanan sorular

| Soru | Sorgu (`supabase/olcum-analiz.sql`) |
|---|---|
| Günlük etkin, yeni cihaz, oturum, cihaz başına oturum | 1 |
| Bugün / son 7 gün / son 30 gün kaç cihaz (DAU, WAU, MAU), platforma göre | 2 |
| Yeni gelen geri dönüyor mu? (1. gün, 2. hafta, 5. hafta; haftalık kohortlar) | 3 |
| Oturum kaç dakika, oturumda kaç tur biter | 4 |
| Hangi oyun ve mod oynanıyor, başlayan tur ne kadar bitiyor, ortalama doğru | 5 |
| Her özellik kaç kez, kaç cihazda (düello, oda, Haritayı tamamla, paylaşım, giriş) | 6 |
| Oturumlar girişsiz mi, misafir mi, hesapla mı | 7 |
| Hangi sürümler kullanılıyor | 8 |
| 90 günden eski dönemlerin haftalık toplamları | 9 |
| Gece işi çalışıyor mu, tablolar ne kadar yer tutuyor | 10 |

## Kimlikler

| | Üretilme | Yaşam süresi | Saklandığı yer |
|---|---|---|---|
| `cihaz_id` | İlk açılışta, rastgele UUID | Uygulama silinene kadar aynı | Uygulamada `@capacitor/preferences` (iOS UserDefaults, Android SharedPreferences); web'de `localStorage` |
| `oturum_id` | Her oturum başında, rastgele UUID | Uygulama 30 dakikadan uzun arka planda kalırsa ya da kapatılırsa biter | Bellekte ve `sessionStorage`'da (web'de sayfa yenilenince oturum sürer) |

- Hesap kimliği olaylara **yazılmaz**, cihaz kimliği hesapla eşlenmez. Mağaza beyanı bu yüzden "kullanıcıya bağlı değil".
  Bunu değiştiren bir iş (ör. olaya `auth.uid()` eklemek) mağaza beyanlarını da değiştirir.
- Bilinen sınırlar: uygulamayı silip yeniden kuran yeni cihaz sayılır; iki cihazda oynayan iki cihaz sayılır; web'de
  Safari 7 gün ziyaret edilmeyen sitenin verisini siler (web'in uzun dönem geri dönüşü düşük görünür).
- Oturumun başı ve sonu `@capacitor/app` `appStateChange` (uygulama) ve `visibilitychange` / `pagehide` (web) ile
  izlenir (`app/components/Olcum.tsx`).

Her olayda: `cihaz_id`, `oturum_id`, `olay`, `zaman` (cihaz saati), `platform` (`ios`/`android`/`web`), `cihaz_tipi`
(`telefon`/`tablet`/`masaustu`), `surum`, `dil` (`tr`/`en`), `gelistirici`.

## Olay sözlüğü (`lib/olcum-olaylar.ts`)

Ad, düello/oda kodu, cevaplanan yerler ve serbest metin **gönderilmez**. Sunucu aynı listeyi denetler;
`tests/olcum.test.ts` ikisinin aynı kaldığını denetler.

| Olay | Ne zaman | `ozellikler` | Kod yeri |
|---|---|---|---|
| `uygulama_acildi` | Her oturumun başında | `giris` (`girissiz`/`misafir`/`hesap`), `ilk_acilis` | `lib/olcum.ts` |
| `tur_basladi` | Tur başlayınca | `tur` (`oyna`/`antrenman`/`gunluk`), `harita` (`turkiye`/`dunya`), `gosterim` (`ad`/`plaka`/`bayrak`/`baskent`), `bicim` (`harita`/`sikli`/`komsuluk`), `kita`, `odak` | `app/page.tsx` |
| `tur_bitti` | Sonuç ekranı açılınca | yukarıdakiler + `dogru`, `soru`, `sure_ms`, `sure_doldu` | `app/page.tsx` |
| `tur_birakildi` | Oynanırken ana ekrana ya da başka tura geçilince | yukarıdakiler + `soru` (cevaplanan) | `app/page.tsx` |
| `bulmaca_basladi` / `bulmaca_bitti` | Haritayı tamamla: ilk dokunuş / son parça | `tur` (`iller`/`ulkeler`/`ilceler`/`bolgeler`), `kume` (bölge, kıta, `all`; `bolgeler`de ülke paketi: `us`, `fr`…), `il` (ilçelerde plaka); bitişte `sure_ms`, `hata` | `MapPuzzle.tsx` |
| `duello_kuruldu` | Düello kurulunca | `harita`, `gosterim`, `kural` | `DuelSetup.tsx` |
| `duello_katildi` | Rakip davetle lobiye gelince | `harita`, `gosterim` | `lib/hooks/useDuel.ts` |
| `duello_bitti` | İzlenen düello bitince | `harita`, `gosterim`, `sonuc` (`kazandi`/`kaybetti`/`berabere`) | `lib/hooks/useDuel.ts` |
| `oda_kuruldu` | Oda kurulunca | `harita`, `gosterim`, `tur_sayisi` | `RoomSetup.tsx` |
| `oda_katildi` | Kurucu olmayan oyuncu lobideki odaya girince | `harita`, `gosterim` | `lib/hooks/useRoom.ts` |
| `paylasildi` | Skor paylaşımı ya da davet bağlantısı | `nereden` (`sonuc`/`gunluk`/`duello`/`oda`), `yol` (`menu`/`kopya`) | `ShareScoreButton.tsx`, `DuelParts.tsx` |
| `giris_yapildi` | Cihazda yeni bir hesapla oturum açılınca | `yontem` (`google`/`apple`/`misafir`/`diger`) | `lib/olcum.ts` (`onAuthStateChange`) |

## Veritabanı (`supabase/schema.sql` → "Ölçüm")

| Tablo | İçerik | Saklama |
|---|---|---|
| `olaylar` | Ham olaylar | 90 gün |
| `cihazlar` | Cihaz başına ilk / son gün, ilk platform ve sürüm, geliştirici mi | Kalıcı |
| `cihaz_gun` | Cihazın etkin olduğu her gün; oturum ve olay sayısı | Kalıcı |
| `olay_gunluk` | Gün × olay × ayrıntı × platform × sürüm: olay, cihaz, oturum sayısı (geliştirici hariç) | Kalıcı |

- **Yazma:** `olaylari_ekle(p_olaylar jsonb)` (`security definer`): 1–50 olaylık dizi; olay adı, platform, alanlar ve
  `ozellikler` boyutu (≤ 1 KB) denetlenir, cihaz başına günde en fazla 1000 olay. Aynı çağrıda `cihazlar` ve `cihaz_gun`
  güncellenir. Tarayıcı tablolara hiç erişemez, yalnızca bu fonksiyonu çağırır.
- **Gün:** cihaz saatinden Türkiye saatiyle; cihaz saati sunucudan 48 saatten fazla saparsa sunucu saati.
- **Gece işi:** `olcum_gece()` her gece 00:00 UTC'de (03:00 Türkiye) `pg_cron` ile: son üç gün yeniden özetlenir (geç
  gelen olaylar da girsin), 90 günden eski ham olaylar silinir.
- Hacim tahmini: günde 100 etkin cihaz × ~30 olay ≈ 3000 satır/gün; 90 günde ≈ 270 bin satır, ~60–80 MB.

## İstemci (`lib/olcum.ts`)

- `kaydet(olay, ozellikler)`: oturumu tazeler (süresi dolmuşsa önce `uygulama_acildi`), olayı cihazdaki kuyruğa yazar.
  Kuyruk 10 olayda, 5 saniyede ya da uygulama arka plana geçince toplu gönderilir (50'lik partiler, en fazla 500
  bekleyen). Ağ hatasında kuyrukta kalır; sunucu reddederse (PostgreSQL hata kodu) parti atılır. Hiçbir zaman oyunu
  bekletmez, hata fırlatmaz.
- **Kapatma:** Profil → Ayarlar → Kullanım istatistikleri. Kapatınca kuyruk silinir, olay ne kuyruğa girer ne gider.
- **Geliştirici işareti** (özete ve sorgulara girmez): yerel geliştirmede her zaman; web'de bir kez `?gelistirici=1`
  (`=0` kaldırır); uygulamada Hakkında'da sürüm satırına art arda yedi dokunuş (yeniden yedi dokunuş kaldırır). Ekran
  görüntüsü çekilen simülatörler ve kendi telefonun işaretlenmeli.

## Gizlilik ve mağaza

| Yer | Durum |
|---|---|
| `app/gizlilik`, `app/kvkk` (TR/EN) | Güncellendi ("Kullanım istatistikleri" bölümü, amaç, meşru menfaat, 90 gün, kapatma); tarih 28 Kasım 2026 — yayın günü değişirse tarih de değişir |
| `ios/App/App/PrivacyInfo.xcprivacy` | Ürün Etkileşimi ve Cihaz Kimliği (bağlı değil, izleme yok, Analiz); UserDefaults gerekçesi CA92.1 |
| App Store Connect → App Privacy | Yayımlandı (29 Kasım 2026) |
| Play Console → Veri güvenliği | Güncellendi, 1.7.0 ile incelemede (29 Kasım 2026) |

## Yayına alma sırası

1. ~~Supabase: pg_cron açıldı, tek seferlik geçiş SQL Editor'de çalıştırıldı (28 Kasım 2026), dosya silindi.~~ Gece
   işi pg_cron yokken kurulmaz; sonradan gerekirse `schema.sql`'deki "Ölçüm" bölümünün sonundaki `do $$ … $$` bloğu
   yeniden çalıştırılır.
2. Web: `main`'e alınınca Vercel yayına alır; veri web'den akmaya başlar, gizlilik sayfaları da yayında olur.
3. App Store Connect'te App Privacy etiketi güncellenir.
4. 1.7.0: sürüm numarası, `lib/versions.ts` notu, paketler; Play'de veri güvenliği formu sürümle birlikte.
5. Bir iki gün sonra `olcum-analiz.sql` 10. sorguyla gece işinin çalıştığı kontrol edilir.
