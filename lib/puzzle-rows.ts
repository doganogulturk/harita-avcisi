import { messages } from "@/lib/i18n";
import { packPlaces, type PackId } from "@/lib/packs";
import { provinces } from "@/lib/turkish-plates";
import { countries } from "@/lib/world-countries";

/**
 * Oyna ekranında "Tamamla" seçiliyken listelenen haritalar (app/components/intro/ModeList.tsx, PuzzleList): her biri bir
 * bulmaca sayfasını açar. Bölge, kıta ve il seçimi o sayfada yapılır.
 */
export type PuzzleRow = { id: "provinces" | "districts" | "countries" | PackId; href: string; title: string; subtitle: string };

/**
 * Bulmaca sayfalarının geri tuşu: ana sayfa Oyna ekranıyla açılır (IntroScreen, ?oyna); soru biçimi "Tamamla" olarak
 * hatırlandığı için oyuncu geldiği listeye döner.
 */
export const PUZZLE_BACK_HREF = "/?oyna";

/**
 * Türkiye'nin ilçe sayısı (lib/districts-data.ts). Ana ekran 27 KB'lık ilçe verisini yüklemesin diye burada sabit;
 * tests/puzzle-rows.test.ts veriyle karşılaştırır.
 */
export const DISTRICT_TOTAL = 973;

/** Ülke bölümünün satırları: Türkiye'de İller ve İlçeler, ülke paketinde paketin bölümleri. */
export function countryPuzzleRows(country: "turkey" | PackId): PuzzleRow[] {
  const text = messages();
  if (country === "turkey") {
    return [
      { id: "provinces", href: "/iller", title: text.provinces.title, subtitle: text.provinces.provinceCount(provinces.length) },
      { id: "districts", href: "/ilceler", title: text.districts.title, subtitle: text.districts.districtCount(DISTRICT_TOTAL) },
    ];
  }
  const { puzzle } = text.packs[country];
  return [{ id: country, href: `/bolgeler?ulke=${country}`, title: puzzle.title, subtitle: puzzle.count(packPlaces(country).length) }];
}

/** Dünya bölümünün satırı: Ülkeler (kıta seçimi bulmaca sayfasında). */
export function worldPuzzleRows(): PuzzleRow[] {
  const text = messages();
  return [{ id: "countries", href: "/ulkeler", title: text.countries.title, subtitle: text.countries.countryCount(countries.length) }];
}
