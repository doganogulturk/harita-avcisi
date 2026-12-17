// Bu dosya scripts/build-pack-neighbors.mjs tarafından üretilir; elle düzenlenmez (düzeltme gerekirse betikteki CORRECTIONS'a).
// Kaynak: public/maps/mx.svg (sha256 9ace662f897996ef); iki bölüm en az 2 ortak sınır köşesi paylaşıyorsa komşudur.

/** Bölüm kimliği → kara sınırı komşularının kimlikleri (alfabetik). */
export const NEIGHBORS: Readonly<Record<string, readonly string[]>> = {
  agu: ["jal", "zac"],
  bcn: ["bcs", "son"],
  bcs: ["bcn"],
  cam: ["roo", "tab", "yuc"],
  chh: ["coa", "dur", "sin", "son"],
  chp: ["oax", "tab", "ver"],
  cmx: ["mex", "mor"],
  coa: ["chh", "dur", "nle", "zac"],
  col: ["jal", "mic"],
  dur: ["chh", "coa", "nay", "sin", "zac"],
  gro: ["mex", "mic", "mor", "oax", "pue"],
  gua: ["jal", "mic", "que", "slp"],
  hid: ["mex", "pue", "que", "slp", "tla", "ver"],
  jal: ["agu", "col", "gua", "mic", "nay", "zac"],
  mex: ["cmx", "gro", "hid", "mic", "mor", "pue", "que", "tla"],
  mic: ["col", "gro", "gua", "jal", "mex", "que"],
  mor: ["cmx", "gro", "mex", "pue"],
  nay: ["dur", "jal", "sin", "zac"],
  nle: ["coa", "slp", "tam"],
  oax: ["chp", "gro", "pue", "ver"],
  pue: ["gro", "hid", "mex", "mor", "oax", "tla", "ver"],
  que: ["gua", "hid", "mex", "mic", "slp"],
  roo: ["cam", "yuc"],
  sin: ["chh", "dur", "nay", "son"],
  slp: ["gua", "hid", "nle", "que", "tam", "ver", "zac"],
  son: ["bcn", "chh", "sin"],
  tab: ["cam", "chp", "ver"],
  tam: ["nle", "slp", "ver"],
  tla: ["hid", "mex", "pue"],
  ver: ["chp", "hid", "oax", "pue", "slp", "tab", "tam"],
  yuc: ["cam", "roo"],
  zac: ["agu", "coa", "dur", "jal", "nay", "slp"],
};

/** Tablonun üretildiği haritanın özeti; harita değişince tests/packs.test.ts uyarır. */
export const NEIGHBORS_SOURCE_HASH = "9ace662f897996ef";
