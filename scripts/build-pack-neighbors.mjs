// Ülke paketlerinin (docs/ULKELER.md) komşuluk tablolarını üretir: node scripts/build-pack-neighbors.mjs
//
// Yöntem scripts/build-neighbors.mjs ile aynı: paket haritasında (ör. public/maps/us.svg) bütün bölümler birlikte
// sadeleştiği için sınırlar aynı köşe noktalarında buluşur; en az MIN_SHARED ortak köşesi olan iki bölüm komşudur.
// Tek köşede değenler (ABD'de Four Corners: Arizona–Colorado, Utah–New Mexico) komşu sayılmaz. Kara komşusu olmayan
// bölüm (Alaska, Hawaii) boş liste alır; komşuluk sorusunda sorulmaz.
//
// Çıktı: lib/packs/<paket>-neighbors.ts. Elle düzenlenmez; düzeltme gerekirse CORRECTIONS'a nedeniyle yazılır.

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const MIN_SHARED = 2;
/** isolated: kara komşusu olmayan bölümler (adalar); tablo bunlarla birebir tutmazsa betik durur. */
const ISOLATED = {
  us: ["ak", "hi"],
  fr: [],
  de: [],
  it: [],
  es: ["gc", "pm", "tf"],
  mx: [],
  jp: ["01", "47"],
  br: [],
};
/** Düzeltmeler: [a, b, "add" | "remove", neden]. */
const CORRECTIONS = {};
const requested = process.argv.slice(2);
const PACKS = Object.entries(ISOLATED)
  .filter(([id]) => requested.length === 0 || requested.includes(id))
  .map(([id, isolated]) => ({ id, map: `public/maps/${id}.svg`, out: `lib/packs/${id}-neighbors.ts`, isolated, CORRECTIONS: CORRECTIONS[id] ?? [] }));

for (const pack of PACKS) {
  const svg = readFileSync(pack.map, "utf8");
  const places = [...svg.matchAll(/<path id="[^"]+" data-loc="([^"]+)"[^>]* d="([^"]+)"/g)].map(([, id, d]) => ({
    id,
    points: new Set([...d.matchAll(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g)].map(([, x, y]) => `${x},${y}`)),
  }));
  const owners = new Map();
  for (const { id, points } of places) for (const point of points) (owners.get(point) ?? owners.set(point, new Set()).get(point)).add(id);
  const shared = new Map();
  for (const set of owners.values()) {
    const list = [...set].sort();
    for (let i = 0; i < list.length; i += 1) for (let j = i + 1; j < list.length; j += 1) shared.set(`${list[i]}-${list[j]}`, (shared.get(`${list[i]}-${list[j]}`) ?? 0) + 1);
  }
  const edges = new Set([...shared].filter(([, count]) => count >= MIN_SHARED).map(([key]) => key));
  for (const [a, b, action] of pack.CORRECTIONS) {
    const key = [a, b].sort().join("-");
    if (action === "add") edges.add(key);
    else edges.delete(key);
  }
  const neighbors = Object.fromEntries(places.map(({ id }) => [id, []]));
  for (const key of edges) {
    const [a, b] = key.split("-");
    neighbors[a].push(b);
    neighbors[b].push(a);
  }
  for (const list of Object.values(neighbors)) list.sort();
  const isolated = Object.entries(neighbors).filter(([, list]) => list.length === 0).map(([id]) => id).sort();
  if (isolated.join() !== [...pack.isolated].sort().join()) {
    console.error(`✗ ${pack.id}: komşusuz beklenen ${pack.isolated.join(", ")}, bulunan ${isolated.join(", ")}`);
    process.exit(1);
  }
  const hash = createHash("sha256").update(svg).digest("hex").slice(0, 16);
  const rows = Object.entries(neighbors).sort(([a], [b]) => a.localeCompare(b)).map(([id, list]) => `  ${/^[a-z_$][\w$]*$/i.test(id) ? id : JSON.stringify(id)}: [${list.map((other) => `"${other}"`).join(", ")}],`).join("\n");
  writeFileSync(
    pack.out,
    `// Bu dosya scripts/build-pack-neighbors.mjs tarafından üretilir; elle düzenlenmez (düzeltme gerekirse betikteki CORRECTIONS'a).
// Kaynak: ${pack.map} (sha256 ${hash}); iki bölüm en az ${MIN_SHARED} ortak sınır köşesi paylaşıyorsa komşudur.

/** Bölüm kimliği → kara sınırı komşularının kimlikleri (alfabetik). */
export const NEIGHBORS: Readonly<Record<string, readonly string[]>> = {
${rows}
};

/** Tablonun üretildiği haritanın özeti; harita değişince tests/packs.test.ts uyarır. */
export const NEIGHBORS_SOURCE_HASH = "${hash}";
`,
  );
  console.log(`✓ ${pack.id}: ${edges.size} komşu çifti, ${places.length} bölüm, kaynak ${hash}`);
}
