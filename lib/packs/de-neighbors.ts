// Bu dosya scripts/build-pack-neighbors.mjs tarafından üretilir; elle düzenlenmez (düzeltme gerekirse betikteki CORRECTIONS'a).
// Kaynak: public/maps/de.svg (sha256 bbbef335fbf40250); iki bölüm en az 2 ortak sınır köşesi paylaşıyorsa komşudur.

/** Bölüm kimliği → kara sınırı komşularının kimlikleri (alfabetik). */
export const NEIGHBORS: Readonly<Record<string, readonly string[]>> = {
  bb: ["be", "mv", "ni", "sn", "st"],
  be: ["bb"],
  bw: ["by", "he", "rp"],
  by: ["bw", "he", "sn", "th"],
  hb: ["ni"],
  he: ["bw", "by", "ni", "nw", "rp", "th"],
  hh: ["ni", "sh"],
  mv: ["bb", "ni", "sh"],
  ni: ["bb", "hb", "he", "hh", "mv", "nw", "sh", "st", "th"],
  nw: ["he", "ni", "rp"],
  rp: ["bw", "he", "nw", "sl"],
  sh: ["hh", "mv", "ni"],
  sl: ["rp"],
  sn: ["bb", "by", "st", "th"],
  st: ["bb", "ni", "sn", "th"],
  th: ["by", "he", "ni", "sn", "st"],
};

/** Tablonun üretildiği haritanın özeti; harita değişince tests/packs.test.ts uyarır. */
export const NEIGHBORS_SOURCE_HASH = "bbbef335fbf40250";
