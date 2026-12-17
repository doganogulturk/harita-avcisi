// ABD paketinin haritasını üretir: node scripts/build-us-maps.mjs (npm run maps:us)
//
// Kaynak: ABD Nüfus Bürosu (Census) "cartographic boundary" eyalet sınırları, 1:5.000.000 (cb_2024_us_state_5m).
// ABD hükümeti eseri, kamu malı. İndirilen ham veri .cache/us/ altında tutulur (depoya girmez); yeniden çalıştırınca
// tekrar indirilmez.
//
// Çıktı: public/maps/us.svg. İzdüşüm Albers USA: Alaska ve Hawaii sol altta küçük kutucukta (ABD haritalarında alışılmış).
// Oynanan 50 eyaletin her biri <path id="ca" data-loc="ca" data-lx data-ly> olur: kimlik küçük harfli posta kısaltması,
// data-lx/ly eyaletin içinde kalan, adının yazılacağı nokta (Haritayı tamamla). Washington DC eyalet değildir: haritada
// görünür ama dokunulmaz (<path class="ctx">). Porto Riko ve diğer topraklar çizilmez. Bütün eyaletler birlikte
// sadeleşir, sınırlar boşluksuz örtüşür (komşuluk tablosu bu ortak köşelerden çıkar: scripts/build-neighbors.mjs).

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import mapshaper from "mapshaper";

const CACHE = ".cache/us";
const ZIP_URL = "https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_state_5m.zip";
const SHP = `${CACHE}/cb_2024_us_state_5m.shp`;
const OUT = "public/maps/us.svg";
/** Haritada hiç çizilmeyen topraklar: Porto Riko, Amerikan Samoası, Guam, Kuzey Mariana Adaları, ABD Virjin Adaları. */
const DROPPED = ["PR", "AS", "GU", "MP", "VI"];
/** Çizilen ama sorulmayan: Washington DC. */
const CONTEXT = ["DC"];
/** Sadeleştirme aralığı (izdüşüm metresi, ~4,5 km): 1000 birimlik genişlikte bir birimden az; dosya küçük kalır. */
const SIMPLIFY = "interval=4500";

function fail(message) {
  console.error(`\n✗ ${message}`);
  process.exit(1);
}

if (!existsSync(SHP)) {
  mkdirSync(CACHE, { recursive: true });
  console.log(`İndiriliyor: ${ZIP_URL}`);
  execFileSync("curl", ["-sSfL", "-o", `${CACHE}/states.zip`, ZIP_URL]);
  execFileSync("unzip", ["-o", "-q", `${CACHE}/states.zip`, "-d", CACHE]);
}

const keep = (codes) => JSON.stringify(codes);
const output = await mapshaper.applyCommands(
  `-i ${SHP} name=states ` +
    `-filter '!${keep(DROPPED)}.includes(STUSPS)' ` +
    `-each 'id=STUSPS.toLowerCase()' -filter-fields id ` +
    `-proj albersusa -simplify ${SIMPLIFY} keep-shapes ` +
    `-filter '!${keep(CONTEXT.map((code) => code.toLowerCase()))}.includes(id)' + name=played ` +
    `-points target=played inner + name=labels -style target=labels r=1 ` +
    `-o out.svg format=svg id-field=id width=1000 precision=0.1 target=states,labels`,
);
const svg = output["out.svg"].toString();

const labels = new Map();
for (const [, x, y, id] of svg.matchAll(/<circle cx="([\d.-]+)" cy="([\d.-]+)"[^>]*id="([^"]+)"\/>/g)) labels.set(id, [x, y]);
const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1];
const context = [];
const played = [];
for (const [, d, attributes, id] of svg.matchAll(/<path d="([^"]+)"([^>]*?) id="([^"]+)"\/>/g)) {
  const fillRule = attributes.includes("evenodd") ? ' fill-rule="evenodd"' : "";
  const path = d.replace(/\s+/g, " ").trim();
  if (CONTEXT.includes(id.toUpperCase())) {
    context.push(`<path class="ctx"${fillRule} d="${path}"/>`);
    continue;
  }
  const [x, y] = labels.get(id) ?? [];
  if (x === undefined) fail(`${id} için etiket noktası yok.`);
  played.push(`<path id="${id}" data-loc="${id}" data-lx="${x}" data-ly="${y}"${fillRule} d="${path}"/>`);
}
if (played.length !== 50) fail(`50 eyalet bekleniyordu, ${played.length} çizildi.`);
if (context.length !== CONTEXT.length) fail("Washington DC çizilmedi.");

// DC önce çizilir: Maryland ve Virginia'nın kenarı üstte kalır.
const result = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">\n${[...context, ...played].join("\n")}\n</svg>\n`;
writeFileSync(OUT, result);
console.log(`✓ ${OUT}: 50 eyalet, ${(result.length / 1024).toFixed(0)} KB`);
