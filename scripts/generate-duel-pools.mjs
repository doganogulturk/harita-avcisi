// Düello sorularını sunucu seçer; bunun için soru havuzlarının bir kopyası supabase/schema.sql içinde durur.
// Bu betik havuzları lib/world-countries.ts'ten okuyup schema.sql'deki işaretli bloğa yazar, böylece iki liste
// birbirinden ayrılmaz. Ülke listesi değişince çalıştırın: node scripts/generate-duel-pools.mjs
import { readFileSync, writeFileSync } from "node:fs";

const countriesSource = readFileSync(new URL("../lib/world-countries.ts", import.meta.url), "utf8");
const countries = [...countriesSource.matchAll(/\{ code: "([a-z]{2})", name: "[^"]+", tier: "(common|rare)" \}/g)].map(
  ([, code, tier]) => ({ code, tier }),
);
if (countries.length === 0) throw new Error("lib/world-countries.ts içinde ülke bulunamadı.");
const capitalsSource = readFileSync(new URL("../lib/world-capitals.ts", import.meta.url), "utf8");
const capitalCodes = new Set([...capitalsSource.matchAll(/^  ([a-z]{2}): "/gm)].map(([, code]) => code));
if (capitalCodes.size === 0) throw new Error("lib/world-capitals.ts içinde başkent bulunamadı.");

// Ülke paketleri (docs/ULKELER.md): bölümlerin hepsi her türde sorulur (kodu ya da merkezi olan pakette her bölümün kodu ve
// merkezi var). Bölümler paketin haritasından okunur (public/maps/<paket>.svg, data-loc); tests/packs.test.ts haritanın
// lib/packs'teki listeyle birebir aynı olduğuna bakar. Sıra lib/packs/index.ts'teki PACK_IDS'le aynı.
const PACKS = ["us", "de", "fr", "it", "es", "mx", "br", "jp"];
const COUNTS = { us: 50, de: 16, fr: 96, it: 110, es: 50, mx: 32, br: 27, jp: 47 };
const packPlaces = Object.fromEntries(
  PACKS.map((pack) => {
    const svg = readFileSync(new URL(`../public/maps/${pack}.svg`, import.meta.url), "utf8");
    const ids = [...svg.matchAll(/data-loc="([a-z0-9]{1,3})"/g)].map(([, id]) => id).sort();
    if (ids.length !== COUNTS[pack]) throw new Error(`public/maps/${pack}.svg içinde ${COUNTS[pack]} bölüm bekleniyordu, ${ids.length} bulundu.`);
    return [pack, ids];
  }),
);

const sqlArray = (codes) => {
  const lines = [];
  for (let index = 0; index < codes.length; index += 16) {
    lines.push("      " + codes.slice(index, index + 16).map((code) => `'${code}'`).join(", "));
  }
  return `array[\n${lines.join(",\n")}\n    ]`;
};

const common = countries.filter((country) => country.tier === "common").map((country) => country.code);
const all = countries.map((country) => country.code);
// Başkent turları, başkenti listede olan ülkelerden sorulur (tartışmalılar ve bağlı topraklar yok).
const capitals = all.filter((code) => capitalCodes.has(code));

const block = `-- duel_pool:başla (scripts/generate-duel-pools.mjs üretir; elle düzenlemeyin)
-- Düello sorularının seçildiği havuzlar. Türkiye'de 81 il (plaka), dünyada lib/world-countries.ts'teki
-- Normal havuzu (${common.length} ülke) ya da tamamı (${all.length} ülke); Bayrak düellosu tamamından, Başkent düellosu
-- lib/world-capitals.ts'te başkenti olan ${capitals.length} ülkeden sorulur. Ülke paketlerinde (yalnızca yarış turu) her
-- türde paketin bütün bölümleri (${PACKS.map((pack) => `${pack} ${packPlaces[pack].length}`).join(", ")}).
create or replace function do_harita_avcisi.duel_pool(p_game_mode text, p_variant text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case
    when p_game_mode = 'turkey' then array(select plate::text from generate_series(1, 81) as plate)
${PACKS.map((pack) => `    when p_game_mode = '${pack}' then ${sqlArray(packPlaces[pack])}\n`).join("")}    when p_variant = 'normal' then ${sqlArray(common)}
    when p_variant = 'capitals' then ${sqlArray(capitals)}
    else ${sqlArray(all)}
  end;
$$;
-- duel_pool:bitir`;

const schemaUrl = new URL("../supabase/schema.sql", import.meta.url);
const schema = readFileSync(schemaUrl, "utf8");
const pattern = /-- duel_pool:başla[\s\S]*?-- duel_pool:bitir/;
if (!pattern.test(schema)) throw new Error("schema.sql içinde duel_pool bloğu bulunamadı.");
writeFileSync(schemaUrl, schema.replace(pattern, () => block));
console.log(`duel_pool güncellendi: ${common.length} Normal, ${capitals.length} Başkent, ${all.length} toplam ülke, ${PACKS.map((pack) => `${packPlaces[pack].length} ${pack}`).join(", ")}.`);
