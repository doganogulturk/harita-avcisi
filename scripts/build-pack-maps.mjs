// ABD dışındaki ülke paketlerinin haritalarını üretir: node scripts/build-pack-maps.mjs [paket…] (npm run maps:packs)
//
// Kaynaklar (ham veri .cache/ altında tutulur, depoya girmez; yoksa indirilir):
// - Natural Earth 1:10m admin-1 (ne_10m_admin_1_states_provinces, 5.1.1, kamu malı): Fransa, Almanya, İspanya, Meksika,
//   Japonya, Brezilya.
// - ISTAT "Confini delle unità amministrative a fini statistici al 1° gennaio 2026" (genelleştirilmiş, CC BY 4.0):
//   İtalya'nın 110 ili. Natural Earth'te Sardinya'nın 2016 öncesi illeri durduğu için İtalya ISTAT'tan gelir.
//
// Çıktı: public/maps/<paket>.svg. Her bölüm <path id data-loc data-lx data-ly> olur (scripts/build-us-maps.mjs ile aynı
// biçim). Her paketin izdüşümü ülkeye uygun bir konik izdüşümdür. Haritaya sığmayan uzak adalar atılır (EXCLUDE), uzak ama
// oynanan bölümler (İspanya'da Kanarya Adaları, Japonya'da Okinawa) haritanın boş köşesine kaydırılır (INSETS). Bütün
// bölümler birlikte sadeleşir; sınırlar aynı köşelerde buluşur (komşuluk tablosu: scripts/build-pack-neighbors.mjs).

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import mapshaper from "mapshaper";

const NE = {
  cache: ".cache/ne",
  url: "https://naciscdn.org/naturalearth/10m/cultural/ne_10m_admin_1_states_provinces.zip",
  shp: ".cache/ne/ne_10m_admin_1_states_provinces.shp",
};
const ISTAT = {
  cache: ".cache/it",
  url: "https://www.istat.it/storage/cartografia/confini_amministrativi/generalizzati/2026/Limiti01012026_g.zip",
  shp: ".cache/it/ProvCM01012026_g/ProvCM01012026_g_WGS84.shp",
};

/** Natural Earth kaydının kimliği: ISO 3166-2 kodunun ülke önekinden sonraki kısmı, küçük harfle (FR-2A → 2a). */
const NE_ID = "iso_3166_2.split('-')[1].toLowerCase()";

/**
 * Paketler. count: beklenen bölüm sayısı. exclude: atılacak ada parçaları (boylam x, enlem y; parçanın merkezi).
 * insets: kaydırılacak bölümler; [dx, dy] harita birimiyle (1000 genişlikte), sağa ve aşağı artı.
 */
const PACKS = {
  fr: {
    source: NE,
    filter: "adm0_a3 == 'FRA' && type_en == 'Metropolitan department'",
    id: NE_ID,
    proj: "+proj=lcc +lat_1=44 +lat_2=49 +lat_0=46.5 +lon_0=3 +datum=WGS84",
    count: 96,
  },
  de: {
    source: NE,
    filter: "adm0_a3 == 'DEU'",
    id: NE_ID,
    proj: "+proj=lcc +lat_1=48.7 +lat_2=53.7 +lat_0=51 +lon_0=10.5 +datum=WGS84",
    count: 16,
  },
  it: {
    source: ISTAT,
    filter: "true",
    id: "SIGLA.toLowerCase()",
    proj: "+proj=lcc +lat_1=38 +lat_2=46 +lat_0=42 +lon_0=12.5 +datum=WGS84",
    count: 110,
  },
  es: {
    source: NE,
    filter: "adm0_a3 == 'ESP' && type_en == 'Autonomous Community'",
    id: NE_ID,
    proj: "+proj=lcc +lat_1=37 +lat_2=43 +lat_0=40 +lon_0=-3.5 +datum=WGS84",
    count: 50,
    // Kuzey Afrika kıyısındaki küçük İspanyol adacıkları (Chafarinas, Alhucemas…) çizilmez.
    exclude: "y < 35.6 && x > -6",
    insets: { gc: [874, -566], tf: [874, -566] },
  },
  mx: {
    source: NE,
    filter: "adm0_a3 == 'MEX' && type_en != ''",
    id: `${NE_ID} == 'dif' ? 'cmx' : ${NE_ID}`,
    proj: "+proj=lcc +lat_1=17.5 +lat_2=29.5 +lat_0=12 +lon_0=-102 +datum=WGS84",
    count: 32,
    // Revillagigedo (Colima) ve Guadalupe Adası (Baja California) kıtadan çok uzakta.
    exclude: "(x < -110 && y < 21) || x < -117.5",
  },
  jp: {
    source: NE,
    filter: "adm0_a3 == 'JPN'",
    id: NE_ID,
    proj: "+proj=lcc +lat_1=33 +lat_2=44 +lat_0=37 +lon_0=136 +datum=WGS84",
    count: 47,
    // Ogasawara, Daitō, Okinotori ve Minamitori adaları.
    exclude: "y < 30 && x > 130.5",
    insets: { 47: [425, -1263] },
  },
  br: {
    source: NE,
    filter: "adm0_a3 == 'BRA'",
    id: NE_ID,
    proj: "+proj=aea +lat_1=-2 +lat_2=-22 +lat_0=-12 +lon_0=-54 +datum=WGS84",
    count: 27,
    // Fernando de Noronha, Rocas, Trindade ve São Pedro e São Paulo.
    exclude: "x > -34.7",
  },
};

function fail(message) {
  console.error(`\n✗ ${message}`);
  process.exit(1);
}

function ensure(source) {
  if (existsSync(source.shp)) return;
  mkdirSync(source.cache, { recursive: true });
  console.log(`İndiriliyor: ${source.url}`);
  execFileSync("curl", ["-sSfL", "-o", `${source.cache}/source.zip`, source.url]);
  execFileSync("unzip", ["-o", "-q", `${source.cache}/source.zip`, "-d", source.cache]);
}

async function build(packId, pack) {
  ensure(pack.source);
  const exclude = pack.exclude ? `-proj wgs84 -explode -filter '!((x, y) => ${pack.exclude})(this.centroidX, this.centroidY)' -dissolve id ` : "";
  const insets = Object.entries(pack.insets ?? {})
    .map(([id, [dx, dy]]) => `-affine where='id == "${id}"' shift=${dx * pack.unit},${-dy * pack.unit} `)
    .join("");
  const output = await mapshaper.applyCommands(
    `-i ${pack.source.shp} encoding=utf8 name=places ` +
      `-filter "${pack.filter}" -each "id=${pack.id}" -filter-fields id ` +
      exclude +
      `-proj '${pack.proj}' ${insets}-simplify interval=${pack.interval} keep-shapes ` +
      `-points inner + name=labels ` +
      `-style target=labels r=1 ` +
      `-o out.svg format=svg id-field=id width=1000 margin=${pack.insets ? 12 : 1} precision=0.1 target=places,labels`,
  );
  return output["out.svg"].toString();
}

/** Bir paketin ilk geçişi: ölçek için (harita birimi kaç metre) izdüşümlü genişliği bulur. */
async function measure(packId, pack) {
  ensure(pack.source);
  const exclude = pack.exclude ? `-proj wgs84 -explode -filter '!((x, y) => ${pack.exclude})(this.centroidX, this.centroidY)' -dissolve id ` : "";
  const output = await mapshaper.applyCommands(
    `-i ${pack.source.shp} encoding=utf8 name=places -filter "${pack.filter}" -each "id=${pack.id}" -filter-fields id ` +
      exclude +
      `-proj '${pack.proj}' -each 'minx=this.bounds[0], miny=this.bounds[1], maxx=this.bounds[2], maxy=this.bounds[3]' -o out.json format=json`,
  );
  const rows = JSON.parse(output["out.json"].toString());
  return rows;
}

const requested = process.argv.slice(2);
for (const [packId, pack] of Object.entries(PACKS)) {
  if (requested.length > 0 && !requested.includes(packId)) continue;
  const rows = await measure(packId, pack);
  if (rows.length !== pack.count) fail(`${packId}: ${pack.count} bölüm bekleniyordu, ${rows.length} bulundu.`);
  const ids = new Set(rows.map((row) => row.id));
  if (ids.size !== rows.length) fail(`${packId}: yinelenen kimlik var.`);
  const mainland = rows.filter((row) => !(row.id in (pack.insets ?? {})));
  const width = Math.max(...mainland.map((row) => row.maxx)) - Math.min(...mainland.map((row) => row.minx));
  pack.unit = width / 1000;
  pack.interval = Math.round(pack.unit * 0.9);
  if (process.env.MEASURE) {
    for (const row of rows.filter((row) => row.id in (pack.insets ?? {}))) console.log(packId, row.id, JSON.stringify(row));
    console.log(packId, "anakara", Math.min(...mainland.map((r) => r.minx)), Math.min(...mainland.map((r) => r.miny)), Math.max(...mainland.map((r) => r.maxx)), Math.max(...mainland.map((r) => r.maxy)), "birim", pack.unit);
  }

  const svg = await build(packId, pack);
  const labels = new Map();
  for (const [, x, y, id] of svg.matchAll(/<circle cx="([\d.-]+)" cy="([\d.-]+)"[^>]*id="([^"]+)"\/>/g)) labels.set(id, [x, y]);
  const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1];
  const played = [];
  for (const [, d, attributes, id] of svg.matchAll(/<path d="([^"]+)"([^>]*?) id="([^"]+)"\/>/g)) {
    const fillRule = attributes.includes("evenodd") ? ' fill-rule="evenodd"' : "";
    const [x, y] = labels.get(id) ?? [];
    if (x === undefined) fail(`${packId}/${id} için etiket noktası yok.`);
    played.push(`<path id="${id}" data-loc="${id}" data-lx="${x}" data-ly="${y}"${fillRule} d="${d.replace(/\s+/g, " ").trim()}"/>`);
  }
  if (played.length !== pack.count) fail(`${packId}: ${pack.count} bölüm bekleniyordu, ${played.length} çizildi.`);
  // Kaydırılan bölümlerin çevresine ince bir çerçeve: yerinden taşındıkları belli olsun (tıklanmaz, class="frame").
  const frames = [];
  if (pack.insets) {
    const points = [...svg.matchAll(/<path d="([^"]+)"[^>]*? id="([^"]+)"\/>/g)]
      .filter(([, , id]) => id in pack.insets)
      .flatMap(([, d]) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]));
    const pad = 10;
    const [x0, y0] = [Math.min(...points.map(([x]) => x)) - pad, Math.min(...points.map(([, y]) => y)) - pad];
    const [x1, y1] = [Math.max(...points.map(([x]) => x)) + pad, Math.max(...points.map(([, y]) => y)) + pad];
    const round = (value) => Math.round(value * 10) / 10;
    frames.push(`<path class="frame" d="M ${round(x0)} ${round(y0)} H ${round(x1)} V ${round(y1)} H ${round(x0)} Z"/>`);
  }
  const result = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">\n${[...frames, ...played].join("\n")}\n</svg>\n`;
  writeFileSync(`public/maps/${packId}.svg`, result);
  console.log(`✓ public/maps/${packId}.svg: ${played.length} bölüm, ${(result.length / 1024).toFixed(0)} KB, viewBox ${viewBox}`);
}
