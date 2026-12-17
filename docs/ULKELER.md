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

## Durum (17 Aralık 2026, `ulkeler` dalı; commit edildi, push edilmedi)

Faz 0 ve Faz 1'in kod tarafı bitti; web'de ve iPhone simülatöründe (Debug) denendi. Mağaza işleri ve geçişin
canlıya alınması kaldı.

- **Paket katmanı:** `lib/packs/` (`index.ts` kayıt, `us.ts` 50 eyalet: tr/en ad, kısaltma, başkent;
  `us-neighbors.ts` üretilir). `GameMode = "turkey" | "world" | PackId`; soru tipi `code` yeni. Sıralamalar `us`,
  `us-codes`, `us-capitals`; günlük, düello ve oda yalnızca `CLASSIC_BOARDS` (Türkiye + Dünya).
- **Harita:** `npm run maps:us` → `public/maps/us.svg` (40 KB, `data-loc`, DC `class="ctx"`) ve komşuluk tablosu
  (`scripts/build-pack-neighbors.mjs`; Four Corners komşu sayılmaz, Alaska ve Hawaii komşusuz).
- **Arayüz:** `lib/home-country.ts` (bölgeden algılama, seçim hatırlanır); Oyna ve Antrenman'da ülke bölümünün başlığı
  seçici (`intro/CountryPicker.tsx`), paket rengi mor; kısaltma rozeti `CodeBadge`; soru başlığında Türkçe adın yanında
  yerel ad; moda göre soru metinleri `lib/mode-text.ts`; oyun içi "başka tur" menüsü ülke + Dünya; profilde paket
  satırları yalnızca oynandıysa ya da ev ülkesiyse. `/eyaletler`: ABD'nin Haritayı tamamla'sı.
- **Sunucu:** `schema.sql` güncel; tek seferlik geçiş `supabase/2026-12-ulkeler.sql` (PGlite'ta eski şemaya karşı
  denendi, iki kez çalıştırılabilir). Paket turu yalnızca `start_ranked_round` ile açılır; eski `start_round` yolundan
  açılan paket turu `finish_round`'da reddedilir. **Canlıda henüz çalıştırılmadı:** o zamana kadar giriş yapmış
  oyuncunun ABD turu yerel sorularla oynanır, kaydedilmez (sonuç ekranı söyler).
- **Testler:** `tests/packs.test.ts` (veri, harita eşleşmesi, komşuluk, ev ülkesi), `tests/sql.test.ts`'te ABD bloğu.

Sıradaki: geçişin canlıya alınması (yayından hemen önce), English (U.S.)
mağaza sayfası ve ABD slaytları, sürüm notları.

## Çalışma biçimi

`ulkeler` dalında; Faz 0 ve Faz 1 birlikte bitince main'e. Supabase geçişi canlıya Faz 1 yayından hemen önce
(eski uygulama yeni türleri görmez, yeni türler eski uygulamayı bozmaz).
