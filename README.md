# Harita Avcısı

Sorulan ili, plakayı, ülkeyi, bayrağı ya da başkenti haritada bul. Türkiye'nin 81 ili ve dünyanın 179 ülkesiyle,
tek başına ya da arkadaşlarınla oynanan bir harita oyunu.

**Oyna:** [haritaavcisi.com](https://haritaavcisi.com)

## Oyunlar

Ana ekranda iki yol var:

- **Tek başıma**
  - **Oyna:** 10 soru, 120 saniye. Giriş gerekmez; giriş yaparsan turların profilinde ve rozetlerinde birikir.
  - **Antrenman:** Süre ve giriş yok. İstediğin kadar oyna, dünyayı ya da kıtaları tek tek çalış.
- **Arkadaşlarımla**
  - **Düello:** Bir arkadaşına kod gönder, aynı sorulara aynı anda cevap verin.
  - **Oda:** Bir grupla birkaç tur boyunca yarışın, oda sıralamasında kim önde görün.

Her oyunda Dünya (ülke adı, bayrak ya da başkent) ve dokuz ülkenin haritası seçilebilir: Türkiye (il adı ya da plaka), ABD,
Almanya, Fransa, İtalya, İspanya, Meksika, Brezilya ve Japonya (bölüm adı, bazılarında kod ve başkent). Türkiye'nin ve
Dünya'nın beş modu için ayrıca her gün bir **günün meydan okuması** var; herkese açık tek sıralama odur (genel bir sıralama yok).

## Öne çıkanlar

- **Türkçe ve İngilizce:** Oyun cihazın diliyle açılır, hesap menüsünden değiştirilebilir. Ülke ve başkent adları,
  rozetler, paylaşım metinleri, sunucu mesajları ve yasal sayfalar da iki dilde (KVKK metninin İngilizcesi bilgi amaçlı
  çeviri; esas metin Türkçe).
- **Oyun gibi açılan ana ekran:** Koyu deniz zemininde büyük yeşil **OYNA** tuşu, altında yan yana sarı **Antrenman** ve
  turuncu **Arkadaşlarla** tuşları, Haritayı tamamla kutusu ve en altta **Günün meydan okuması** girişi: bugünün özetini
  (Bugün 2/5, gün serisi) gösteren tek satır. Dokununca alttan açılan sayfada Türkiye ve Dünya bölümleri ve modlar,
  her biri bugünkü durumuyla (Başla, ✓ skor, Bırakıldı) görünür; tuşlar basılabilir oyun tuşları. Davet kodu
  Arkadaşlarla ekranındaki
  alana yazılır; kodun düello mu oda mı olduğunu oyun kendisi bulur. Oyna ve Antrenman'da beş mod (İller, Plakalar,
  Ülkeler, Bayraklar, Başkentler) renkli karolardır; karoya dokununca tur hemen başlar. Düello ve Oda'da aynı karolarla mod seçilir,
  yanında seçime göre haritada canlı bir önizleme döner ("🏛️ Kanberra hangi ülke?" → Avustralya yeşil yanar).
- **İlçeler (Haritayı tamamla):** Bir il seç; bütün ilçeleri haritada boş gelir. Haritadan bir ilçeye, listeden adına
  dokun, doğruysa ilçe yeşile döner ve adı haritaya yazılır. 81 il, 973 ilçe; yanlış eşleşme süreye 5 saniye ekler.
- **Başkentler:** Ekrana başkent gelir, sen ülkesini bulursun; cevaptan sonra ülkenin adı da yazar. 174 ülke (başkenti
  tartışmalı olanlar ve bağlı topraklar yok), Türkçe yazımla (Pekin, Moskova, Varşova).
- **Günün meydan okuması:** Her gün beş mod için herkese aynı 10 soru, günde bir hak, günlük sıralama, gün serisi ve
  paylaşılabilir sonuç (🟩🟥 kareleriyle). Giriş gerekir (misafir de olur). Ana ekrandaki Günlük karosundan açılır.
- **Rozetler:** Gün serisi, kusursuz turlar, 81 il, 100 ülke, düello galibiyetleri, kürsü ve zirve gibi 17 başarı; yeni
  rozet sonuç ekranında kutlanır. Kürsü, zirve ve şimşek günün meydan okumasından kazanılır (kürsü ve zirve için o gün
  modu en az 3 oyuncu bitirmiş olmalı).
- **Profil:** Tur özeti, rozetler, düello galibiyet ve mağlubiyetleri (kiminle, hangi modda, ne zaman), her moddaki en
  iyi sonucun ve son turların. Profili yalnızca sen görürsün.
- **Diğer uygulamalarım:** Profil'in altında geliştiricinin öbür uygulamaları: simgeye dokun ya da sahneyi kaydır, App Store
  rozeti seçili olanı açar. Sence yalnızca Türkçe arayüzde, bölüm Android'de görünmez (`lib/other-apps.ts`).
- **Şıklı soru biçimi:** Oyna ve Antrenman'da haritaya dokunmak yerine haritada sarı işaretli yeri dört şıktan bul; yanlış şıklar
  aynı bölgeden ya da kıtadan gelir. Her mod kendi gösterimini kullanır (ad, bayrak, başkent, plaka). Ayar ekranından seçilir.
- **Komşuluk sorusu:** Oyna ve Antrenman'da, İller'de: haritada işaretli il için "X ile komşu olan hangisi?" sorusu, dört şık; kaydedilmez. Cevaptan sonra
  işaretli ilin bütün komşuları haritada görünür. İl komşulukları il haritasından üretilir ve Wikidata ile OpenStreetMap'e karşı doğrulanmıştır.
- **Doğrulanan skor:** Giriş yapmış oyuncunun Oyna turunun soruları sunucuda seçilir ve skor bu sorulara göre
  doğrulanır; süreyi de sunucu ölçer. Girişsiz oyuncunun turu ve Antrenman hiçbir yere kaydedilmez.
- **Hızlı tempo:** Oyna ve Antrenman'da doğru cevaptan sonra yaklaşık 1 saniyede sonraki soruya geçilir; yanlış cevapta
  doğru yer en fazla 3 saniye gösterilir, haritaya dokununca hemen geçilir. Günün meydan okumasında ve odada herkes için
  her cevaptan sonra 3 saniye beklenir.
- **Oyun hissi:** Harita denizde kum renginde; üstte koyu oyun göstergesi, beyaz soru kartı, kalın süre çubuğu (son 10
  saniyede yanıp söner, tıklar), kaçıncı soruda olduğunu gösteren soru akışı çubuğu ve 🔥 seri rozeti. Yanlış cevapta
  dokunulan yerin adı haritanın altında çarpıyla yazar. Doğru cevapta dokunulan yerden "+1" uçar. Kısa ses efektleri (doğru,
  yanlış, seri, bitiş; ses dosyası yok, Web Audio ile üretilir) hesap menüsünden kapatılabilir. Sonuçta 1–3 yıldız,
  kusursuz turda konfeti.
- **Öğreten harita:** Yanlış cevapta tıklanan yerin adı yazar; doğru yer küçükse (Malta, Dominika) harita oraya
  yakınlaşır. Tur sonunda soru soru döküm görünür.
- **Telefonda dikey ve yatay:** Bütün ekranlar ve oyunlar dikeyde de oynanır. Dikeyde ilk oyundan önce yan çevirmeyi
  ve iki parmakla yakınlaştırmayı gösteren kısa bir ipucu açılır; yatayda harita iki kat büyür.

## Nerede oynanır

- **Web:** Tarayıcıdan, kurulum gerekmeden. Ana ekrana uygulama olarak da eklenebilir.
- **Android:** Google Play'de kapalı testte, sürüm 1.1.0 (yukarıdaki özelliklerin hepsiyle). Mağaza sayfası Türkçe ve
  İngilizce.
- **iOS (iPhone ve iPad):** [App Store'da](https://apps.apple.com/tr/app/id6828617508), sürüm 1.1.1. Mağaza sayfası Türkçe
  ve İngilizce.

Google hesabınla (iOS uygulamasında Apple hesabınla da) ya da misafir olarak giriş yapabilirsin; Oyna ve Antrenman için
giriş gerekmez, giriş yaparsan turların profilinde birikir.

## Yol haritası

Sıradaki işler, öncelik sırasıyla:

1. **İlçeler:** kişisel rekorlar ve il koleksiyonu (profilde tamamlanan iller), sonra aynı oyun tipiyle ülkelerin
   eyaletleri.
2. **Yeni içerik:** Türkiye'de bölgeler ve komşu iller (il haritasıyla).
3. **Android'in herkese açılması:** kapalı testten üretim kanalına geçiş (Google Play'in kapalı test koşulu tamamlanınca
   üretim erişimi başvurusu).

Teknik işler:

- **Yayın sırası:** Bu sürümdeki değişiklikler için önce `supabase/schema.sql` Supabase'de çalıştırılmalı, sonra site ve
  uygulamalar yayınlanmalı. Kısa beklemeyle biten turlar eski sunucunun en kısa süre kontrolüne (30 saniye) takılır ve
  kaydedilemez.
- **10–17 Kasım 2026 civarı:** eski tur açma yolunu (`start_round`) kapatmak. Android 1.0.0, yarış turunu sorularını
  kendisi seçerek bu yoldan açıyor; sunucu bu turların skorunu yalnızca süre ve biçimden denetleyebiliyor. 1.1.0 soruları
  sunucuya seçtiriyor (`start_ranked_round`). Oyuncuların çoğu güncelleyince eski yol kapatılır ve skor doğrulaması bütün
  turlarda geçerli olur; güncellemeyen eski sürüm tur skorunu kaydedemez.
- Ana sayfa bileşeninin (`app/page.tsx`) sadeleştirilmesi.

App Store incelemesinden istenmeden geçti; sonraki bir incelemede istenirse:

- Günün sıralamasında görünen adlar için bildirme ve gizleme (Kural 1.2; oyuncular yalnızca ad yazıyor, sohbet yok).
- Apple ile giren oyuncu hesabını silince Apple'daki bağlantının da kaldırılması (Sign in with Apple REST API; Apple'dan
  bir gizli anahtar ve sunucu tarafında bir çağrı gerekir).

Sonraya bırakılan fikirler: karanlık tema, misafir hesabı Google hesabına bağlama, profilde zayıf yerlere özel
antrenman.

## Geliştirme

Oyunun saf mantığı, veri bütünlüğü ve sunucu fonksiyonları için otomatik testler var (`npm test`): sunucu testleri
`supabase/schema.sql`'i bellekte çalışan bir PostgreSQL'e yükleyip puan doğrulamasını, günlük meydan okumayı, başkent
havuzunu, kod alanını ve rozetleri dener. Kurulum ve ayrıntılar: [docs/GELISTIRME.md](docs/GELISTIRME.md)

## Yasal

[Gizlilik Politikası](https://haritaavcisi.com/gizlilik) ·
[KVKK Aydınlatma Metni](https://haritaavcisi.com/kvkk) ·
[Kullanım Koşulları](https://haritaavcisi.com/kullanim-kosullari) ·
[Hesap Silme](https://haritaavcisi.com/hesap-silme)

Site çerezsiz, anonim ziyaret istatistiği tutar (Vercel Web Analytics); iOS ve Android uygulamalarında analitik yok.
