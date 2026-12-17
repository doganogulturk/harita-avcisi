// Bu dosya scripts/build-pack-neighbors.mjs tarafından üretilir; elle düzenlenmez (düzeltme gerekirse betikteki CORRECTIONS'a).
// Kaynak: public/maps/br.svg (sha256 9472e21468441207); iki bölüm en az 2 ortak sınır köşesi paylaşıyorsa komşudur.

/** Bölüm kimliği → kara sınırı komşularının kimlikleri (alfabetik). */
export const NEIGHBORS: Readonly<Record<string, readonly string[]>> = {
  ac: ["am", "ro"],
  al: ["ba", "pe", "se"],
  am: ["ac", "mt", "pa", "ro", "rr"],
  ap: ["pa"],
  ba: ["al", "es", "go", "mg", "pe", "pi", "se", "to"],
  ce: ["pb", "pe", "pi", "rn"],
  df: ["go"],
  es: ["ba", "mg", "rj"],
  go: ["ba", "df", "mg", "ms", "mt", "to"],
  ma: ["pa", "pi", "to"],
  mg: ["ba", "es", "go", "ms", "rj", "sp"],
  ms: ["go", "mg", "mt", "pr", "sp"],
  mt: ["am", "go", "ms", "pa", "ro", "to"],
  pa: ["am", "ap", "ma", "mt", "rr", "to"],
  pb: ["ce", "pe", "rn"],
  pe: ["al", "ba", "ce", "pb", "pi"],
  pi: ["ba", "ce", "ma", "pe", "to"],
  pr: ["ms", "sc", "sp"],
  rj: ["es", "mg", "sp"],
  rn: ["ce", "pb"],
  ro: ["ac", "am", "mt"],
  rr: ["am", "pa"],
  rs: ["sc"],
  sc: ["pr", "rs"],
  se: ["al", "ba"],
  sp: ["mg", "ms", "pr", "rj"],
  to: ["ba", "go", "ma", "mt", "pa", "pi"],
};

/** Tablonun üretildiği haritanın özeti; harita değişince tests/packs.test.ts uyarır. */
export const NEIGHBORS_SOURCE_HASH = "9472e21468441207";
