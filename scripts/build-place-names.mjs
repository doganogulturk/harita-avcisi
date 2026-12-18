/**
 * Yer adlarını altı dilde üretir: lib/i18n/places/<dil>.ts (de, fr, it, es, pt, ja). `npm run places`.
 *
 * - Dünya ülkeleri: CLDR (Node'un içindeki ICU, Intl.DisplayNames), üstüne aşağıdaki düzeltmeler.
 * - Başkentler, paket bölümleri ve merkezleri, Türkiye illeri (yalnız Japonca): Wikidata etiketleri (CC0). Sorgu
 *   sonuçları .cache/wikidata/ altında saklanır; yeniden indirmek için klasörü silin.
 *
 * Dosyaya yalnız uygulamanın kendiliğinden göstereceği addan farklı olanlar yazılır: ülke ve başkentte İngilizce ad,
 * pakette paket o dildeyse yerel ad, değilse İngilizce ad (lib/packs/index.ts). Wikidata etiketindeki "Provinz",
 * "préfecture d'" gibi idari ekler atılır; atınca aynı paketteki başka bir adla çakışan ek kalır (État de Mexico).
 * Eşleşmeyen ya da şüpheli her şey konsola yazılır, düzeltmesi aşağıdaki tablolara eklenir.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { BR_PLACES } from "../lib/packs/br.ts";
import { DE_PLACES } from "../lib/packs/de.ts";
import { ES_PLACES } from "../lib/packs/es.ts";
import { FR_PLACES } from "../lib/packs/fr.ts";
import { IT_PLACES } from "../lib/packs/it.ts";
import { JP_PLACES } from "../lib/packs/jp.ts";
import { MX_PLACES } from "../lib/packs/mx.ts";
import { US_STATES } from "../lib/packs/us.ts";
import { CAPITALS_EN, COUNTRY_NAMES_EN } from "../lib/i18n/places-en.ts";
import { provinces } from "../lib/turkish-plates.ts";

const LOCALES = ["de", "fr", "it", "es", "pt", "ja"];
const CLDR_TAG = { de: "de", fr: "fr", it: "it", es: "es", pt: "pt-BR", ja: "ja" };
const PACK_LANGUAGE = { us: "en", fr: "fr", de: "de", it: "it", es: "es", mx: "es", jp: "ja", br: "pt" };

/** Paketler: satırlar ve Wikidata'da bölümü bulan özellik (ISO 3166-2 ya da Fransa'da INSEE département kodu). */
const PACKS = {
  us: { rows: US_STATES, property: "P300", key: (id) => `US-${id.toUpperCase()}` },
  fr: { rows: FR_PLACES, property: "P2586", key: (id) => id.toUpperCase() },
  de: { rows: DE_PLACES, property: "P300", key: (id) => `DE-${id.toUpperCase()}` },
  it: { rows: IT_PLACES, property: "P300", key: (id) => `IT-${id.toUpperCase()}` },
  es: { rows: ES_PLACES, property: "P300", key: (id) => `ES-${id.toUpperCase()}` },
  mx: { rows: MX_PLACES, property: "P300", key: (id) => `MX-${id.toUpperCase()}` },
  jp: { rows: JP_PLACES, property: "P300", key: (id) => `JP-${id}` },
  br: { rows: BR_PLACES, property: "P300", key: (id) => `BR-${id.toUpperCase()}` },
};

/**
 * Elle düzeltmeler: dil → tablo → kimlik → ad. Wikidata'da olmayan, eski ya da oyunda tuhaf duran adlar.
 * Tablolar: countries, capitals, provinces, `<paket>` (bölüm adı), `<paket>-seats` (merkez).
 */
// null: Wikidata etiketi alınmaz, uygulama kendi adına düşer (Sardinya'nın 2026 illeri Wikidata'da eski adlarıyla).
const SARDINIA = { ci: null, ot: null };
const OVERRIDES = {
  de: {
    countries: { cd: "Demokratische Republik Kongo", cg: "Republik Kongo", ci: "Elfenbeinküste", bn: "Brunei", md: "Moldau" },
    capitals: { tm: "Aschgabat" },
    us: { nm: null },
    it: { ...SARDINIA, ao: "Aostatal", bz: "Südtirol", tn: "Trient" },
    es: { bi: "Biskaya", pm: "Balearen", na: "Navarra" },
    mx: { mex: "Bundesstaat Mexiko" },
    "mx-seats": { cmx: "Mexiko-Stadt" },
  },
  fr: {
    countries: { cd: "République démocratique du Congo", cg: "République du Congo", mm: "Myanmar" },
    de: { hb: "Brême" },
    es: { s: "Cantabrie" },
    it: { ...SARDINIA, ag: "Agrigente", en: null, rg: "Raguse", mb: "Monza et Brianza", pu: "Pesaro et Urbino", og: "Ogliastra", ao: "Vallée d'Aoste" },
    "mx-seats": { cmx: "Mexico" },
  },
  it: {
    countries: { cd: "Repubblica Democratica del Congo", cg: "Repubblica del Congo", mm: "Myanmar" },
    capitals: { kg: "Bishkek", tj: "Dushanbe", tm: "Ashgabat", kw: "Kuwait City" },
    es: { o: "Asturie", na: "Navarra" },
    mx: { mex: "Stato del Messico" },
    "mx-seats": { cmx: "Città del Messico" },
  },
  es: {
    countries: { ci: "Costa de Marfil", mm: "Myanmar" },
    it: { ...SARDINIA, rm: "Roma", sr: "Siracusa", ao: "Valle de Aosta", to: "Turín" },
  },
  pt: {
    countries: { cd: "República Democrática do Congo", mm: "Mianmar" },
    capitals: { be: "Bruxelas", md: "Chisinau", sz: "Mbabane", kw: "Cidade do Kuwait" },
    us: { ny: "Nova York", nj: "Nova Jersey" },
    "fr-seats": { 33: null, 45: null, 66: null, 76: null, 84: null },
    it: { ...SARDINIA, mi: "Milão", na: "Nápoles", rm: "Roma", sr: "Siracusa", tn: "Trento", ao: "Vale de Aosta", to: "Turim" },
    es: { c: null, va: null, le: null, o: "Astúrias", pm: "Ilhas Baleares", s: "Cantábria", na: "Navarra" },
    mx: { nay: "Nayarit", mex: "Estado do México" },
    "mx-seats": { cmx: "Cidade do México" },
  },
  ja: {
    countries: { cd: "コンゴ民主共和国", cg: "コンゴ共和国", mm: "ミャンマー" },
    capitals: { be: "ブリュッセル", cn: "北京", jp: "東京", kp: "平壌", kr: "ソウル", lu: "ルクセンブルク", tw: "台北", gq: "マラボ" },
    fr: { 73: "サヴォワ県" },
    "de-seats": { be: "ベルリン", hh: "ハンブルク" },
    it: {
      ao: "ヴァッレ・ダオスタ",
      ba: "バーリ県",
      bo: "ボローニャ県",
      ct: "カターニア県",
      ge: "ジェノヴァ県",
      mi: "ミラノ県",
      ve: "ヴェネツィア県",
      tn: "トレント自治県",
      fi: "フィレンツェ県",
      na: "ナポリ県",
      pa: "パレルモ県",
      rc: "レッジョ・カラブリア県",
      me: "メッシーナ県",
      ag: "アグリジェント県",
      ca: "カリャリ県",
      cl: "カルタニッセッタ県",
      en: "エンナ県",
      rg: "ラグーザ県",
      sr: "シラクーザ県",
      tp: "トラーパニ県",
      to: "トリノ県",
      ci: "スルチス・イグレジエンテ県",
      ot: "ガッルーラ北東サルデーニャ県",
    },
    es: { cs: "カステリョン県", o: "アストゥリアス州", s: "カンタブリア州", lo: "ラ・リオハ州", na: "ナバラ州" },
    "mx-seats": { cmx: "メキシコシティ", tla: "トラスカラ" },
  },
};
const override = (locale, table, id) => {
  const value = OVERRIDES[locale][table]?.[id];
  return value === null ? null : value;
};

/** Etiketin başındaki ya da sonundaki idari ek (dil başına). */
const STRIP = {
  de: [/^(Provinz|Präfektur|Département|Metropolitanstadt|Bundesstaat|Region|Autonome Provinz|Freies Gemeindekonsortium|Land) /, / \((Provinz|Département|Bundesstaat|Präfektur|Italien|Spanien|Mexiko|Japan|Brasilien|Frankreich|Bundesland)\)$/],
  fr: [/^(province|préfecture|ville métropolitaine|État|état|département|province autonome|libre consortium municipal|land) (de |d'|d’|du |des |de la )/i, / \((province|département|État|préfecture|Italie|Espagne|Mexique|Japon|Brésil)\)$/i],
  it: [/^(provincia|prefettura|città metropolitana|stato|dipartimento|provincia autonoma|libero consorzio comunale) (di |del |della |dell'|dell’|de |d')/i, / \((provincia|stato|dipartimento|prefettura)\)$/i],
  es: [/^(provincia|prefectura|ciudad metropolitana|estado|departamento|provincia autónoma|libre consorcio municipal) (de |del |de la |d')/i, / \((provincia|estado|departamento|prefectura)\)$/i],
  pt: [/^(província|prefeitura|cidade metropolitana|estado|departamento|província autónoma|província autônoma|città metropolitana|libero consorzio comunale) (de |do |da |dos |das |di |d')/i, / \((província|estado|departamento|prefeitura)\)$/i],
  ja: [/\s*[(（][^)）]*[)）]$/],
};

const CACHE = ".cache/wikidata";
// "mul": Wikidata'da birçok dilde aynı yazılan adın tek etiketi (Arizona, Berlin); dilin kendi etiketi yoksa o kullanılır
// (Japoncada kullanılmaz, Latin harfli olur).
const LANGS = ["en", "mul", ...LOCALES.filter((locale) => locale !== "pt"), "pt", "pt-br"];

async function sparql(name, query) {
  const file = `${CACHE}/${name}.json`;
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  let response;
  for (let attempt = 1; ; attempt++) {
    response = await fetch(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`, {
      headers: { "User-Agent": "harita-avcisi-place-names/1.0 (build script)", Accept: "application/sparql-results+json" },
    });
    if (response.ok) break;
    if (attempt === 4) throw new Error(`${name}: ${response.status}`);
    await new Promise((resolve) => setTimeout(resolve, attempt * 5000));
  }
  // Etiketin dili (xml:lang) "lang" alanına alınır.
  const rows = (await response.json()).results.bindings.map((row) => ({
    ...Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value.value])),
    lang: row.label?.["xml:lang"],
  }));
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(file, JSON.stringify(rows));
  return rows;
}

const langFilter = `FILTER(LANG(?label) IN (${LANGS.map((lang) => `"${lang}"`).join(", ")}))`;

/** Özelliğin değeri → öğe → dil → etiket; öğenin merkezi (P36, bitmemiş) → dil → etiket. */
async function itemsBy(name, property, filter) {
  const items = await sparql(
    `${name}-items`,
    `SELECT ?key ?item ?label WHERE { ?item wdt:${property} ?key . ${filter} ?item rdfs:label ?label . ${langFilter} }`,
  );
  const seats = await sparql(
    `${name}-seats`,
    `SELECT ?key ?item ?seat ?label WHERE { ?item wdt:${property} ?key . ${filter} ?item p:P36 ?statement . ?statement ps:P36 ?seat .
      FILTER NOT EXISTS { ?statement pq:P582 ?end } ?seat rdfs:label ?label . ${langFilter} }`,
  );
  const collect = (rows, idKey) => {
    const byKey = new Map();
    for (const row of rows) {
      const candidates = byKey.get(row.key) ?? new Map();
      const id = row[idKey];
      const labels = candidates.get(id) ?? {};
      labels[row.lang] = row.label;
      candidates.set(id, labels);
      byKey.set(row.key, candidates);
    }
    return byKey;
  };
  return { items: collect(items, "item"), seats: collect(seats, "seat") };
}

const normalize = (text) =>
  (text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/** Karşılaştırmada idari kelimeler sayılmaz: "Madrid Province", "Ōtsu-shi", "Oaxaca City". */
const loose = (text) =>
  normalize(
    (text ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\b(province|prefecture|city|state|department|metropolitan|of|the|shi|de|xicotencatl)\b/gi, ""),
  );

/**
 * Adayları İngilizce (ya da yerel) adla eşleştirir. Kodla bulunan tek aday adı tutmasa da alınır (`lenient`, paketler:
 * kod kesin, ad farkı ekten); başkentte alınmaz. Alınmayan ve tutmayan konsola yazılır, düzeltmesi OVERRIDES'a.
 */
function pick(candidates, names, what, lenient = false) {
  if (!candidates) return undefined;
  const wanted = names.map(normalize);
  const all = [...candidates.values()];
  for (const labels of all) labels.en ??= labels.mul;
  const match = all.find((labels) => wanted.includes(normalize(labels.en))) ?? all.find((labels) => names.map(loose).includes(loose(labels.en)));
  if (match) return match;
  if (lenient && all.length === 1) {
    console.warn(`  ? ${what}: Wikidata "${all[0].en ?? ""}" ≠ ${names.join(" / ")} (alındı)`);
    return all[0];
  }
  console.warn(`  ! ${what}: ${all.length} aday, hiçbiri ${names.join(" / ")} değil (${all.map((labels) => labels.en).join(", ")})`);
  return undefined;
}

function label(labels, locale) {
  if (!labels) return undefined;
  const own = locale === "pt" ? (labels["pt-br"] ?? labels.pt) : labels[locale];
  return own ?? (locale === "ja" ? undefined : labels.mul);
}

function strip(text, locale) {
  let result = text;
  for (const pattern of STRIP[locale]) result = result.replace(pattern, "");
  return result.charAt(0).toLocaleUpperCase(locale) + result.slice(1);
}

/**
 * Resmî uzun ad yerine kısa ad: etiket kısa adı kelime olarak içeriyorsa (Freie Hansestadt Bremen, Oaxaca de Juárez,
 * Pachuca de Soto) kısa ad kalır.
 */
function shorten(name, fallback) {
  if (name === fallback || !fallback) return name;
  const escaped = fallback.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[\\s-])${escaped}($|[\\s,-])`, "u").test(name) ? fallback : name;
}

/** Etiketi olmayan, İngilizce ya da yerel ada düşen adlar; sonda listelenir. */
const missing = [];

const result = Object.fromEntries(LOCALES.map((locale) => [locale, { countries: {}, capitals: {}, provinces: {}, packs: {} }]));

// --- Dünya: ülkeler (CLDR) ve başkentler (Wikidata) ---
const codes = Object.keys(COUNTRY_NAMES_EN).sort();
for (const locale of LOCALES) {
  const names = new Intl.DisplayNames([CLDR_TAG[locale]], { type: "region" });
  for (const code of codes) {
    const name = override(locale, "countries", code) ?? names.of(code.toUpperCase());
    if (name && name !== COUNTRY_NAMES_EN[code]) result[locale].countries[code] = name;
  }
}
const world = await itemsBy("countries", "P297", `VALUES ?key { ${codes.map((code) => `"${code.toUpperCase()}"`).join(" ")} } ?item wdt:P31 wd:Q3624078 .`);
for (const code of Object.keys(CAPITALS_EN).sort()) {
  const country = world.seats.get(code.toUpperCase());
  const capital = pick(country, [CAPITALS_EN[code]], `başkent ${code}`);
  for (const locale of LOCALES) {
    const name = override(locale, "capitals", code) ?? label(capital, locale);
    if (name && name !== CAPITALS_EN[code]) result[locale].capitals[code] = name;
  }
}

// --- Türkiye illeri: yalnız Japonca (katakana) ---
const turkey = await itemsBy("turkey", "P300", `FILTER(STRSTARTS(?key, "TR-"))`);
for (const province of provinces) {
  const labels = pick(turkey.items.get(`TR-${String(province.plate).padStart(2, "0")}`), [province.city], `il ${province.city}`, true);
  // Türkçe ve İngilizcede olduğu gibi il adı ekisiz yazılır (İstanbul, イスタンブール; "県" yok).
  const name = OVERRIDES.ja.provinces?.[province.plate] ?? label(labels, "ja")?.replace(/県$/, "");
  if (name) result.ja.provinces[province.plate] = name;
  else console.warn(`  ! il ${province.city}: Japonca ad yok`);
}

// --- Paketler ---
for (const [pack, { rows, property, key }] of Object.entries(PACKS)) {
  const prefix = property === "P300" ? `FILTER(STRSTARTS(?key, "${key("x").split("-")[0]}-"))` : "";
  const data = await itemsBy(`pack-${pack}`, property, prefix);
  const names = Object.fromEntries(LOCALES.map((locale) => [locale, {}]));
  const seats = Object.fromEntries(LOCALES.map((locale) => [locale, {}]));
  for (const row of rows) {
    const en = row.en ?? row.local;
    const item = pick(data.items.get(key(row.id)), [en, row.local], `${pack} ${row.id}`, true);
    const seatRow = row.seat === undefined ? undefined : typeof row.seat === "string" ? { local: row.seat } : row.seat;
    const seatEn = seatRow && (seatRow.en ?? seatRow.local);
    const seatItem = seatRow && pick(data.seats.get(key(row.id)), [seatEn, seatRow.local], `${pack} ${row.id} merkezi`, true);
    for (const locale of LOCALES) {
      // Paketin kendi dilinde yerel ad kullanılır (lib/packs'teki satır); Wikidata'ya bakılmaz.
      if (PACK_LANGUAGE[pack] === locale) continue;
      const fixed = override(locale, pack, row.id);
      const raw = label(item, locale);
      const name = fixed === null ? null : (fixed ?? (raw && shorten(strip(raw, locale), en)));
      if (name && name !== en) names[locale][row.id] = { name, raw: fixed ?? raw };
      if (name === undefined) missing.push(`${locale} ${pack} ${row.id} (${en})`);
      if (seatRow) {
        const seatFixed = override(locale, `${pack}-seats`, row.id);
        const seatRaw = label(seatItem, locale);
        const seatName = seatFixed === null ? null : (seatFixed ?? (seatRaw && shorten(strip(seatRaw, locale), seatEn)));
        if (seatName && seatName !== seatEn) seats[locale][row.id] = seatName;
        if (seatName === undefined) missing.push(`${locale} ${pack}-seats ${row.id} (${seatEn})`);
      }
    }
  }
  for (const locale of LOCALES) {
    // Eki atınca başka bir bölümün adıyla aynı olan ad (État de Mexico → Mexico) etiketin tamamıyla kalır.
    const counts = new Map();
    for (const row of rows) {
      const shown = names[locale][row.id]?.name ?? (row.en ?? row.local);
      counts.set(shown, (counts.get(shown) ?? 0) + 1);
    }
    const packNames = {};
    for (const [id, { name, raw }] of Object.entries(names[locale])) packNames[id] = counts.get(name) > 1 && raw ? raw : name;
    const entry = {};
    if (Object.keys(packNames).length) entry.names = packNames;
    if (Object.keys(seats[locale]).length) entry.seats = seats[locale];
    if (Object.keys(entry).length) result[locale].packs[pack] = entry;
  }
}

if (missing.length) console.warn(`Etiketi olmayan (${missing.length}):\n  ${missing.join("\n  ")}`);

// --- Yazma ---
const quote = (key) => (/^[a-z_][a-z0-9_]*$/i.test(key) ? key : JSON.stringify(key));
const object = (record, indent) => {
  const entries = Object.entries(record);
  if (!entries.length) return "{}";
  const pad = " ".repeat(indent);
  return `{\n${entries.map(([key, value]) => `${pad}  ${quote(key)}: ${typeof value === "string" ? JSON.stringify(value) : object(value, indent + 2)},`).join("\n")}\n${pad}}`;
};
for (const locale of LOCALES) {
  const upper = locale.toUpperCase();
  const body = `/** Üretildi: scripts/build-place-names.mjs (CLDR ${process.versions.icu}, Wikidata). Elle değiştirmeyin; düzeltmeler betikte. */
import type { LocalePlaces } from "./types";

export const PLACES_${upper}: LocalePlaces = ${object(result[locale], 0)};
`;
  writeFileSync(`lib/i18n/places/${locale}.ts`, body);
  const packCount = Object.values(result[locale].packs).reduce((sum, entry) => sum + Object.keys(entry.names ?? {}).length + Object.keys(entry.seats ?? {}).length, 0);
  console.log(
    `${locale}: ${Object.keys(result[locale].countries).length} ülke, ${Object.keys(result[locale].capitals).length} başkent, ${Object.keys(result[locale].provinces).length} il, ${packCount} paket adı`,
  );
}
