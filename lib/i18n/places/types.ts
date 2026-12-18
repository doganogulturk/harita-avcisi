import type { PackId } from "@/lib/packs";

/**
 * Bir dildeki yer adları (Türkçe ve İngilizce dışındaki diller). scripts/build-place-names.mjs Wikidata'dan ve CLDR'dan
 * üretir; elle düzeltmeler betikteki düzeltme tablosundadır. Yalnız İngilizceden (paketin kendi dilindeyse yerel addan)
 * farklı olan adlar yazılır; olmayan ad oradan gelir.
 */
export type LocalePlaces = {
  /** Dünya: ülke kodu → ülke adı. */
  countries: Readonly<Record<string, string>>;
  /** Dünya: ülke kodu → başkent. */
  capitals: Readonly<Record<string, string>>;
  /** Türkiye: plaka → il adı (yalnız Japoncada, katakana; diğer dillerde il adı Türkçe yazılır). */
  provinces: Readonly<Record<string, string>>;
  /** Ülke paketleri: bölüm kimliği → ad, merkez. */
  packs: Partial<Record<PackId, { names?: Readonly<Record<string, string>>; seats?: Readonly<Record<string, string>> }>>;
};
