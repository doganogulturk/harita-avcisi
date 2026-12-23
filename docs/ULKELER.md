# Ülke paketleri: tasarım ve yol haritası

Amaç: Harita Avcısı'nı Türkiye dışında da bulunur kılmak. Her ülkeden oyuncu kendi ülkesinin bölümlerini (eyalet,
prefektür, département…) oynayabilsin, başka ülkelere de geçebilsin. Dönen küre fikri şimdilik rafta (17 Aralık 2026).
Şimdilik yalnız iOS düşünülür (Play'de üretim erişimi yok).

## Kararlar (17 Aralık 2026)

- **Sıra:** önce altyapı (Faz 0), sonra deneme ülkesi **ABD** (Faz 1, yeni dil gerektirmez), ölçüm, sonra diğer
  paketler ve diller (Faz 2).
- **Diller:** dil, onu oynanır kılan ülke paketiyle gelir. Hedef: 8 dil (TR, EN + DE, FR, ES, IT, JA, PT-BR).
- **Ülkeler:** ABD, Fransa, Almanya, İtalya, İspanya, Meksika, Japonya, Brezilya. Hindistan (tartışmalı sınır),
  Birleşik Krallık (karışık idari yapı), Kanada/Avustralya (az bölüm) şimdilik yok.
- **Ülkeye özgü modlar:** plakaların genellemesi "Kodlar" modu; yalnız halkın gerçekten bildiği bir kod varsa açılır
  (TR plaka, FR département numarası, DE araç plakası, IT il kısaltması, US/BR eyalet kısaltması). Başkentlerin
  karşılığı "Merkezler" (ABD ve Almanya eyalet başkentleri gibi).
- **Geçiş:** herkes her ülkeyi oynar; ana ekran "ev ülkesi"yle açılır. Dil ve ülke bağımsızdır.
- **Yer adları:** arayüz dilindeki ad; farklıysa altında küçük yerel ad.

## Kavram: ülke paketi

Türkiye ilk paket olur; her yeni ülke aynı tanımı doldurur:

| Alan | Türkiye | ABD |
|---|---|---|
| Kimlik (`GameMode`) | `turkey` (eski kayıtlar bozulmasın diye aynı) | `us` |
| Bölüm adı | il | eyalet (state) |
| Bölümler | 81 il, kimlik plaka (`"34"`) | 50 eyalet, kimlik posta kısaltması (`"ca"`) |
| Harita | `public/maps/turkey.svg` (`data-plakakodu`) | `public/maps/us.svg` (`data-loc`) |
| Kodlar modu | Plakalar (`34`) | Eyalet kısaltmaları (`CA`) |
| Merkezler modu | — | Eyalet başkentleri (Sacramento) |
| Komşuluk | `lib/turkish-neighbors.ts` | haritadan aynı yöntemle üretilir |
| Haritayı tamamla | İller (7 bölge + tümü), İlçeler | Eyaletler (tümü; bölgeler sonra) |
| Denizaşırı | yok | Alaska ve Hawaii köşede küçük kutucukta (ABD haritalarında alışılmış) |

Paket dosyaları `lib/packs/<kimlik>.ts` altında: bölüm listesi (kimlik, ad/dil, yerel ad, kod, merkez), modlar,
harita adresleri. `lib/game.ts`'teki `mode === "turkey"` dalları pakete sorar hâle gelir.

## Faz 0: altyapı

1. **Paket katmanı:** `GameMode = "world" | PackId`. `isPlateChoice` → kodlar modu; soru tipi `plate` → `code`,
   `capital` ülke paketinde "merkez" anlamına gelir. Veritabanındaki tür adları korunur: Türkiye'de kodlar `plates`,
   yeni paketlerde `codes`; merkezler `capitals` (oyun modu ayrı olduğu için dünyanınkiyle karışmaz).
2. **Harita:** `LOCATION_SELECTOR`, `locationIdOf`, `normalizeLocationId`, `locationName` paketten okur. Yeni haritalar
   tek biçimde `data-loc` taşır; Türkiye'ninki değişmez.
3. **Ev ülkesi:** `lib/home-country.ts`. Seçim hatırlanır; ilk açılışta cihaz dilinin bölgesinden (`en-US` → ABD,
   `tr` → Türkiye). Paketi olmayan bölgede varsayılan: **açık karar** (aşağıda).
4. **Arayüz:** Oyna ekranındaki "🇹🇷 Türkiye" başlığı ülke seçici olur ("🇺🇸 ABD ▾"); altındaki satırlar paketin
   modlarıdır (Eyaletler, Kısaltmalar, Başkentler). Dünya bölümü aynen kalır. Ana ekrandaki Haritayı tamamla karoları
   ev ülkesine göre (Türkiye'de Ülkeler/İller/İlçeler; ABD'de Ülkeler/Eyaletler). Günün meydan okuması: Dünya + ev
   ülkesi.
5. **Sunucu (Supabase):** `game_mode` kısıtlarına `us`; `start_round`, `start_ranked_round`, `finish_round`, günlük,
   düello ve odadaki tür denetimleri ve yer kimliği desenleri paket başına. Soru havuzları
   `scripts/generate-duel-pools.mjs` gibi lib'den üretilip `schema.sql`'deki işaretli bloğa yazılır (iki liste ayrılmaz).
   Tek seferlik geçiş dosyası `supabase/2026-12-ulkeler.sql`, PGlite ile denenir; SQL Editor'de sen çalıştırırsın.
   Rozetler ilk sürümde yalnız Türkiye/Dünya'da kalır.
6. **Testler:** her paket için veri testi (bölüm sayısı, kimlik deseni, haritayla eşleşme, komşuluk simetrisi), ev
   ülkesi seçimi, SQL'de yeni tür kabulü.

## Faz 1: ABD paketi

- **Veri:** ABD Nüfus Bürosu (Census) "cartographic boundary" eyalet sınırları (`cb_…_us_state_5m`). ABD hükümeti
  eseri, kamu malı; posta kısaltmaları içinde. Yedek: Natural Earth admin-1 (kamu malı). İndirme `.cache/` altına,
  depoya girmez; betik `scripts/build-us-maps.mjs` (mapshaper, `-proj albersusa`: Alaska ve Hawaii kutucukta).
- **Kapsam:** 50 eyalet. Washington DC ve Porto Riko sorulmaz (eyalet değiller); DC haritada görünür ama dokunulmaz.
- **Adlar:** İngilizce resmî ad; Türkçe arayüzde Türkçe yazılış (Kaliforniya, Teksas, Pensilvanya…) ve altında
  İngilizcesi. Başkentler 50 (adları iki dilde aynı). Kaynak: tr/en Wikipedia listeleri, elle denetim.
- **Mağaza:** ASC'ye English (U.S.) yerelleştirmesi eklenir (şu an English U.K. var); ABD'ye yönelik alt başlık ve
  anahtar kelimeler (US states, state capitals…), ABD ekranlı slaytlar (`scripts/magaza`).
- **Ölçüm:** 2–4 hafta App Store Analytics'te ABD indirmeleri ve `us` turlarının sayısı (docs/OLCUM.md olayları).

## Faz 2: diğer paketler ve diller

Her paket = veri betiği + bölüm adları + (varsa) kodlar/merkezler + o dilin arayüz çevirisi + dünya ülke/başkent
adları o dilde + mağaza sayfası ve slaytlar. Önerilen sıra ve seviyeler:

| Paket | Ana mod | Kolay/zor | Kodlar | Dil |
|---|---|---|---|---|
| Fransa | 96 département | 13 région | Département numarası | FR |
| Almanya | 16 eyalet | ~400 ilçe (zor) | Araç plakası (ilçe seviyesinde) | DE |
| İtalya | 107 il | 20 bölge | İl kısaltması | IT |
| İspanya | 50 il | 17 özerk bölge | — | ES |
| Meksika | 32 eyalet | — | — | ES |
| Japonya | 47 prefektür | — | — | JA |
| Brezilya | 27 eyalet | — | Eyalet kısaltması | PT-BR |

Dünya modunun ülke adları yeni dillere tarayıcıdaki ülke adı listesinden (CLDR) üretilip dosyaya yazılır (cihazdan
cihaza fark olmasın diye çalışma anında değil), başkent adları Wikidata'dan (CC0); ikisi de elle denetlenir.

## Açık kararlar (17 Aralık 2026'da kapandı)

1. **Paketi olmayan bölgede ev ülkesi:** Dünya öne çıkar, ülke bölümü "Bir ülke seç" der ve ABD'yi gösterir; ana ekranın
   Haritayı tamamla karoları da Ülkeler + Eyaletler olur. Bu sürümden önce oynamış oyuncu (eski harita kaydı var) cihaz
   dili ne olursa olsun Türkiye'de kalır.
2. **Marka adı (Faz 1):** English (U.S.) sayfasında "Map Hunter: Geography Quiz", alt başlık ABD'ye yönelik.
3. **Washington DC:** sorulmaz, haritada soluk görünür.
4. **Veri:** Census `cb_2024_us_state_5m` `.cache/us` altına indirildi (kamu malı; Kullanım Koşulları'ndaki kaynak
   tablosunda).

## Kararlar (18 Aralık 2026)

- **Mağazadan önce bütün ülkeler:** ABD tek başına çıkmaz; sekiz paket (ABD + yedi ülke) ve altı yeni dilin çevirisi
  bitince tek sürümde mağazaya (2.0.0, yalnız iOS; 1.9.0 diye planlanmıştı). Ölçüm (Faz 1'deki ABD denemesi) bu yüzden ayrı yapılmaz.
- **Seviye:** ilk sürümde her ülkenin tek ana haritası; kolay/zor seviyeler (Fransa'nın 13 région'u, İtalya'nın 20 bölgesi,
  İspanya'nın 17 özerk bölgesi) sonra.
- **Veri:** Natural Earth admin-1 (5.1.1, kamu malı) Fransa, Almanya, İspanya, Meksika, Japonya ve Brezilya için. İtalya
  ISTAT'tan (1 Ocak 2026 sınırları, CC BY 4.0): Natural Earth'te Sardinya'nın 2016 öncesi illeri duruyor, 2026'dan beri
  Sardinya'da 8 birim var, İtalya toplamı 110. İkisi de Kullanım Koşulları'ndaki kaynak tablosunda.
- **Modlar:** kodlar modu ABD, Fransa (département numarası), İtalya (il kısaltması), Brezilya (eyalet kısaltması);
  merkezler modu ABD, Almanya ve Meksika (eyalet başkenti), Fransa (préfecture), Japonya (県庁所在地; Tokyo'da Shinjuku),
  Brezilya. İspanya'da yalnız iller (il kodu bilinmiyor, il merkezlerinin çoğu ille aynı adda).
- **Türkçe adlar:** bölüm adı eyalet / departman / il / prefektörlük; yer adları Türkçe Vikipedi'deki yazılış (Bavyera,
  Aşağı Saksonya, Floransa, Venedik, Cenova, Biskaya, Valensiya, Meksiko), yoksa yerel ad.

## Durum (18 Aralık 2026, `ulkeler` dalı; commit edildi, push edilmedi)

Sekiz paketin kod tarafı bitti; web'de denendi (ABD ayrıca iPhone simülatöründe). Altı dilin çevirisi de bitti (aşağıda
"Diller"); commit edilmedi. Sıradaki: dil geçişini canlıda çalıştırmak, simülatörde denemek, sonra mağaza.

| Paket | Bölüm | Kimlik | Kodlar | Merkezler | Harita |
|---|---|---|---|---|---|
| ABD | 50 eyalet | posta kısaltması `ca` | Kısaltma | Başkent | Census, Alaska ve Hawaii kutucukta |
| Fransa | 96 département | numara `75`, `2a` | Numara | Préfecture | NE, anakara + Korsika |
| Almanya | 16 eyalet | ISO `by` | — | Başkent | NE |
| İtalya | 110 il | plaka `mi` | Kısaltma | — | ISTAT 2026 |
| İspanya | 50 il | ISO `m`, `se` | — | — | NE, Kanarya Adaları çerçevede sol altta |
| Meksika | 32 eyalet | ISO `jal`, `cmx` | — | Başkent | NE, uzak adalar yok |
| Japonya | 47 prefektörlük | JIS `01`–`47` | — | Merkez | NE, Okinawa çerçevede sol üstte, Ogasawara yok |
| Brezilya | 27 eyalet | UF `sp` | Kısaltma | Başkent | NE, okyanus adaları yok |

- **Paket katmanı:** `lib/packs/` (`index.ts` kayıt; `<paket>.ts` bölüm listesi, satır biçimi `types.ts`: yerel ad, varsa
  İngilizce ve Türkçe ad, kod, merkez; `<paket>-neighbors.ts` üretilir). Merkez adı da dile göre (Münih / Munich).
- **Harita:** `npm run maps:us` (Census) ve `npm run maps:packs` (`scripts/build-pack-maps.mjs`: Natural Earth ve ISTAT,
  `.cache/` altına iner; ülkeye göre konik izdüşüm, uzak adalar atılır, Kanarya ve Okinawa çerçeveli köşeye kaydırılır)
  + `scripts/build-pack-neighbors.mjs` (adalar komşusuz: İspanya'da Balear ve Kanarya, Japonya'da Hokkaido ve Okinawa).
- **Metinler:** `lib/i18n/pack-text.ts` kalıpları; tr.ts ve en.ts yalnız kelimeleri (ve Türkçe ekli hallerini) verir.
- **Arayüz:** ülke seçici dokuz ülke (menü kayar); ev ülkesi bölge koduyla (`fr-FR` → Fransa; bölgesiz `ja` → Japonya).
  Haritayı tamamla `/bolgeler?ulke=fr` (eski `/eyaletler`), ana ekran karosu ev ülkesinin bölüm adıyla.
- **Sunucu:** `schema.sql` sekiz paketi kapsıyor. Tek seferlik geçiş (`supabase/2026-12-ulkeler.sql`) PGlite'ta eski
  şemaya karşı denendi, 18 Aralık 2026'da canlıda çalıştırıldı ve silindi. Paket kimlikleri `^[a-z0-9]{1,3}$`; seçilen yer paketin havuzunda olmalı
  (`finish_round`). Tür denetimi lib/packs'teki hasCodes / hasSeats ile aynı; `tests/sql.test.ts` ikisini karşılaştırır.
  Havuzlar haritalardan üretilir (`scripts/generate-duel-pools.mjs`).

### Diller (18 Aralık 2026; DE, FR, ES, IT, JA, PT-BR)

Kararlar: logo alt yazısı ve mağaza adı her dilde "Map Hunter"; dil seçici profilde açılır liste (sekiz dil, iki sütun);
yasal sayfalar yeni dillerde İngilizce gösterilir (üstte "bu sayfa İngilizce ve Türkçe" notu); Japoncada yer adları
katakana, Türkiye'nin 973 ilçesi Latin harfle kalır, 81 il katakana ve ekisiz (イスタンブール).

- **Altyapı:** `lib/i18n/index.ts` `LOCALES` sekiz dil, `LOCALE_INFO` (ad, bayrak, BCP 47 etiketi). Cihaz dili
  `localeFromLanguage` ile (`de-AT` → de, `pt-PT` → pt, tanınmayan → en). `lang` özniteliği Portekizcede `pt-BR`.
- **Sözlükler:** `lib/i18n/{de,fr,it,es,pt,ja}.ts`, yapısı tr.ts ile aynı (tip denetler; `tests/i18n.test.ts` anahtarları
  karşılaştırır). Her dosyada o dilin paket kalıbı (`dePackText` vb.: cins, artikel, Japoncada sayaç 50州 / 47都道府県).
  İspanyolca Meksika'da da doğal olsun diye "vosotros" yok; Portekizce Brezilya ("você").
- **Yer adları:** `npm run places` (`scripts/build-place-names.mjs`) `lib/i18n/places/<dil>.ts` üretir: ülke adları CLDR
  (`Intl.DisplayNames`), başkentler, paket bölümleri, merkezler ve Japonca il adları Wikidata'dan (CC0; SPARQL sonuçları
  `.cache/wikidata/`). Elle düzeltmeler betikteki `OVERRIDES`. Paketin kendi dilindeki arayüzde yerel ad kullanılır
  (Japonca arayüzde 宮崎県); dosyada ad yoksa İngilizce ad.
- **Sıralama ve arama:** `compareNames` arayüz diline göre sıralar; `searchKey` aksan ve büyük/küçük harf farkını yok sayar.
- **Sunucu mesajları:** `SERVER_TEXTS` her dil için; test her `raise exception` mesajının her dilde karşılığını arar.
- **Ölçüm:** `olaylar.dil` sekiz dili kabul eder. Tek seferlik geçiş (`supabase/2026-12-diller.sql`) PGlite'ta eski
  şemaya karşı denendi, 18 Aralık 2026'da canlıda çalıştırıldı ve silindi.
- **Kaynaklar:** Kullanım Koşulları tablosuna Wikidata (CC0) ve Unicode CLDR eklendi; tarih 18 Aralık 2026.
- **Denendi:** web'de 375x812, 320x568, 800x380, 1280x800 (dil seçici, ana sayfa, Almanca bölge bulmacası, Japonca
  Almanya turu); dar ekranda kesilen kısa notlar kısaltıldı.

Sürüm 2.0.0 oldu: sürüm notları sekiz dilde (`lib/versions.ts`); mağaza sayfası ve slaytlar on App Store Connect
dilinde girildi (docs/APP-STORE.md, "Sürüm 2.0.0"). Yapı 10 yüklendi, TestFlight'ta; 18 Aralık 2026'da incelemeye gönderildi ve yayına girdi.
Siteye 2.0.1 ile, 22 Aralık 2026'da main'e alınarak çıktı.

### Düello ve oda (23 Aralık 2026)

Sekiz ülke düello ve odada da oynanır; modlar Oyna'daki gibi (adlar, varsa kodlar ve merkezler). Günün meydan okuması
bilerek Türkiye ve Dünya'da kaldı: 18 yeni günlük sıralama az oyuncuyu çok listeye böler. İleride istenirse biçimi
"Günün ülkesi" olsun: her gün tek ülke, sırayla döner. Şıklı, Komşuluk ve Tamamla düello ve odada yok; yeni rozet de yok.

- **Sunucu:** `duels` ve `rooms` kısıtları, `duel_check_settings`, `start_room` (küçük ülkede yer ancak hepsi sorulunca
  tekrar gelir) ve `start_room_round` (turun soruları `game_rounds`'a yazılır, yoksa `finish_round` paket turunu
  reddeder). Tek seferlik geçiş `supabase/2026-12-oda-duello-ulkeleri.sql`, PGlite'ta eski şemaya karşı denendi,
  23 Aralık 2026'da canlıda çalıştırıldı ve silindi.
- **Eski uygulamalar:** 2.0.x ülke odasına ve düellosuna katılabilir; mod adı "fr · normal" gibi görünür ve kod / merkez
  düellosunda soru olarak yerin adı çıkar. 1.8 ve öncesinde ülke haritası yoktur. Davet bağlantısı tarayıcıda açıldığı
  için bu yalnız kodu eski uygulamaya yazanda olur.
- **Ev ülkesi düzeltmesi:** Oyna, Türkiye ya da Dünya turunda eski harita kaydını (`intro-map`) da yazıyordu; ülkesini
  menüden seçmemiş oyuncu sonraki açılışta "eski sürümden gelen" sayılıp Türkiye'ye düşüyordu. Artık yazılmıyor.

## Çalışma biçimi

`ulkeler` dalında; bütün paketler ve diller bitince main'e. Supabase geçişi canlıda (18 Aralık 2026): eski uygulama
yeni türleri görmez, yeni türler eski uygulamayı bozmaz.
