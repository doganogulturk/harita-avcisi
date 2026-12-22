// App Store iPhone slaytlarının ham ekranlarını çeker: node scripts/magaza/cek.mjs [takım ...] (önce npm run build)
//
// Takım = mağaza sayfası: bir arayüz dili ve o sayfanın ülkesi (TAKIMLAR). İspanyolcanın iki takımı var: İspanya (es) ve
// Meksika (mx). Ekranlarda o ülkenin haritası oynanır; Türkiye takımında ilçe bulmacası, diğerlerinde ülkenin bulmacası.
//
// capture-store-screenshots.mjs'in yolu: derlenmiş site (out/) yerelde sunulur, Chrome (puppeteer-core) ile gezilir,
// Supabase'e giden istekler uydurma verilerle yanıtlanır, dış adresler kesilir. Canlı veritabanına bir şey yazılmaz,
// gerçek oyuncuların adı görünmez. Bütün ekranlar dikey; telefonun durum çubuğu ciz.py'de çizildiği için görünüm
// 402 × 820 (iPhone 6,3" ekranından durum çubuğu payı çıkarılmış), 3x: 1206 × 2460.
// Yer adları ve arayüz metinleri uygulamanın kendi kodundan okunur (jiti): her dilde sorulan yer tanınır, bulmacada doğru
// ada dokunulur.
//
// Çıktı: release/app-store/slayt/ham/<takım>/<ekran>.png; sıra ve başlıklar scripts/magaza/metinler.py'de.

import { createServer } from "node:http";
import { mkdir, readFile, rm, stat } from "node:fs/promises";
import path from "node:path";
import { createJiti } from "jiti";
import puppeteer from "puppeteer-core";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const OUT_DIR = path.join(ROOT, "out");
const HAM = path.join(ROOT, "release", "app-store", "slayt", "ham");
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORT = 4175;
const BASE = `http://localhost:${PORT}`;
const VIEWPORT = { width: 402, height: 820, deviceScaleFactor: 3, isMobile: true, hasTouch: true };

/** Mağaza sayfaları: arayüz dili, ev ülkesi ve sonuç ekranındaki uydurma oyuncu adı. */
const TAKIMLAR = {
  tr: { locale: "tr", country: "turkey", player: "Ayşe" },
  en: { locale: "en", country: "us", player: "Emma" },
  de: { locale: "de", country: "de", player: "Lena" },
  fr: { locale: "fr", country: "fr", player: "Chloé" },
  it: { locale: "it", country: "it", player: "Giulia" },
  es: { locale: "es", country: "es", player: "Lucía" },
  mx: { locale: "es", country: "mx", player: "Sofía" },
  pt: { locale: "pt", country: "br", player: "Ana" },
  ja: { locale: "ja", country: "jp", player: "Yui" },
};

/** Dokunma turunda sorulacak yerler (önce bunlar; eksik kalırsa paketin diğer yerleri). Türkiye'de plaka. */
const DOKUN = {
  turkey: ["6", "34", "35", "7", "1", "25", "61", "16", "27", "42"],
  us: ["tx", "ca", "co", "ny", "fl", "il", "az", "ga", "wa", "pa"],
  de: ["by", "nw", "ni", "bw", "he", "sn", "th", "rp", "bb", "mv"],
  fr: ["13", "69", "33", "31", "59", "67", "44", "35", "29", "21"],
  it: ["mi", "to", "fi", "na", "ba", "ve", "pg", "ge", "bo", "pa"],
  es: ["m", "b", "se", "v", "z", "na", "le", "cc", "bu", "gr"],
  mx: ["jal", "chh", "nle", "oax", "ver", "son", "yuc", "pue", "gua", "coa"],
  jp: ["13", "27", "23", "01", "14", "26", "40", "34", "04", "15"],
  br: ["sp", "mg", "ba", "rj", "rs", "pr", "am", "go", "pe", "ce"],
};
/** Şıklı turu dünya ülkeleriyle oynanır. */
const SIKLI = ["is", "it", "jp", "eg", "ar", "ca", "in", "au", "mx", "ke"];
const PLAYER_ID = "00000000-0000-4000-8000-000000000001";

// --- Uygulamanın kendi kodu: yer adları, paketler, arayüz metinleri ---
const jiti = createJiti(import.meta.url, { alias: { "@": ROOT } });
const i18n = await jiti.import(path.join(ROOT, "lib/i18n/index.ts"));
const game = await jiti.import(path.join(ROOT, "lib/game.ts"));
const { PACKS } = await jiti.import(path.join(ROOT, "lib/packs/index.ts"));
const { DISTRICTS } = await jiti.import(path.join(ROOT, "lib/districts-data.ts"));

/** Ülkenin bütün yer kimlikleri (Türkiye'de plaka). */
const placeIds = (country) => (country === "turkey" ? Array.from({ length: 81 }, (_, index) => String(index + 1)) : PACKS[country].places.map((place) => place.id));

/** Haritada yerin seçicisi. */
const placeSelector = (country, id) => (country === "turkey" ? `#game-map [data-plakakodu="${id.padStart(2, "0")}"]` : `#game-map [data-loc="${id}"]`);

// --- Yerel sunucu: out/ klasörü, uzantısız adresler .html'e gider (Vercel'deki gibi). ---
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".woff2": "font/woff2", ".txt": "text/plain", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json" };
async function resolveFile(urlPath) {
  const clean = decodeURIComponent(urlPath.split("?")[0]);
  for (const candidate of [clean, `${clean}.html`, path.join(clean, "index.html")]) {
    const file = path.join(OUT_DIR, candidate);
    if (!file.startsWith(OUT_DIR)) return null;
    try {
      if ((await stat(file)).isFile()) return file;
    } catch {
      // sıradaki aday
    }
  }
  return null;
}
const server = createServer(async (request, response) => {
  const file = await resolveFile(request.url ?? "/");
  if (!file) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream" });
  response.end(await readFile(file));
});
await new Promise((resolve) => server.listen(PORT, resolve));

const env = await readFile(path.join(ROOT, ".env.local"), "utf8");
const SUPABASE_URL = env.match(/NEXT_PUBLIC_SUPABASE_URL=(\S+)/)?.[1];
if (!SUPABASE_URL) throw new Error(".env.local içinde NEXT_PUBLIC_SUPABASE_URL yok.");
const PROJECT_REF = new URL(SUPABASE_URL).hostname.split(".")[0];

// --- Uydurma sunucu yanıtları ---
let questions = [];
let locationStats = [];
function mockSupabase(takim, requestUrl, method) {
  const url = new URL(requestUrl);
  const route = url.pathname;
  if (route === "/auth/v1/user") return { id: PLAYER_ID, aud: "authenticated", role: "authenticated", app_metadata: { provider: "anonymous" }, user_metadata: { display_name: takim.player } };
  if (route.endsWith("/rpc/start_ranked_round")) return { round_id: "00000000-0000-4000-8000-0000000000aa", questions };
  if (route.endsWith("/rpc/my_daily")) return { day: "2026-12-18", streak: 6, started: [], results: [] };
  if (route.endsWith("/rpc/my_badges")) return [];
  if (route.includes("/rpc/")) return null;
  if (route.endsWith("/location_stats")) return locationStats;
  if (method === "GET") return [];
  return null;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function openPage(context, takim) {
  const page = await context.newPage();
  await page.setViewport(VIEWPORT);
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    const url = request.url();
    if (url.startsWith(BASE)) return request.continue();
    if (url.startsWith(SUPABASE_URL)) {
      if (request.method() === "OPTIONS") return request.respond({ status: 204, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" } });
      return request.respond({
        status: 200,
        headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Content-Type": "application/json" },
        body: JSON.stringify(mockSupabase(takim, url, request.method())),
      });
    }
    return request.abort();
  });
  const session = {
    access_token: "screenshot.session.token",
    refresh_token: "screenshot-refresh",
    token_type: "bearer",
    expires_in: 3600 * 24 * 365,
    expires_at: Math.floor(Date.now() / 1000) + 3600 * 24 * 365,
    user: { id: PLAYER_ID, aud: "authenticated", role: "authenticated", app_metadata: { provider: "anonymous" }, user_metadata: { display_name: takim.player } },
  };
  await page.evaluateOnNewDocument(
    (values) => {
      for (const [key, value] of Object.entries(values)) if (localStorage.getItem(key) === null || key.endsWith("locale")) localStorage.setItem(key, value);
    },
    {
      "harita-avcisi:locale": takim.locale,
      "harita-avcisi:home-country": takim.country,
      "harita-avcisi:guide-seen": "1",
      "harita-avcisi:play-tips-seen": "1",
      "harita-avcisi:style-choose-seen": "1",
      "harita-avcisi:style-neighbors-seen": "1",
      "harita-avcisi:district-sort": "name",
      [`sb-${PROJECT_REF}-auth-token`]: JSON.stringify(session),
    },
  );
  return page;
}

/** Yan çevirme ipucunu ve benzeri kapatılabilir ipuçlarını kapatır. */
async function closeHints(page) {
  await page.evaluate(() => {
    for (const button of document.querySelectorAll('button[aria-label="İpucunu kapat"], button[aria-label="Close tip"]')) button.click();
  });
}

/** Haritada bir yere klavyeyle (odak + Enter) cevap verir; dokunmatik ölçümlerden bağımsız. */
async function answer(page, selector) {
  const found = await page.evaluate((query) => {
    const element = document.querySelector(query);
    element?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    return Boolean(element);
  }, selector);
  if (!found) throw new Error(`Haritada yok: ${selector}`);
}

/** Haritayı tamamla: verilen parçaları haritada seçip adlarına dokunarak yerleştirir. */
async function placePieces(page, pieces) {
  for (const { id, name } of pieces) {
    const selected = await page.evaluate((pieceId) => {
      const element = document.querySelector(`.puzzle-map path[id="${pieceId}"], .puzzle-map [data-loc="${pieceId}"]`);
      element?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      return Boolean(element);
    }, id);
    if (!selected) throw new Error(`Bulmacada parça yok: ${id}`);
    await sleep(60);
    const placed = await page.evaluate((wanted) => {
      const button = [...document.querySelectorAll("section button")].find((candidate) => candidate.textContent?.trim() === wanted);
      button?.click();
      return Boolean(button);
    }, name);
    if (!placed) throw new Error(`Bulmacada ad tuşu yok: ${name}`);
    await sleep(140);
  }
}

let dir = "";
async function shot(page, name) {
  await page.screenshot({ path: path.join(dir, `${name}.png`) });
  console.log(`  ${path.relative(ROOT, path.join(dir, `${name}.png`))}`);
}

/** Ana ekran açılır, açılış animasyonu biter. */
async function home(page) {
  await page.goto(`${BASE}/`, { waitUntil: "networkidle0" });
  await sleep(3400);
}

/** Ana ekran → OYNA → Oyna ekranı (soru biçimi önceden yazılır). */
async function openPlay(page, style) {
  await page.evaluate((value) => localStorage.setItem("harita-avcisi:answer-style", value), style);
  await home(page);
  await page.click("button.play-breathe");
  await sleep(1000);
}

/** Oyna ekranında bir grubun (ülke ya da dünya) n'inci satırına dokunur; ülke seçici sayılmaz. */
async function pickRow(page, sectionLabel, index) {
  const clicked = await page.evaluate(
    (label, rowIndex) => {
      const section = [...document.querySelectorAll("section[aria-label]")].find((candidate) => candidate.getAttribute("aria-label") === label);
      const rows = section ? [...section.querySelectorAll("button:not([aria-haspopup]):not([role])")] : [];
      rows[rowIndex]?.click();
      return rows.length;
    },
    sectionLabel,
    index,
  );
  if (clicked <= index) throw new Error(`"${sectionLabel}" grubunda ${index}. satır yok (${clicked} satır).`);
}

/** Oyna → soru biçimi → bir grubun ilk satırı; sorular verilen sırayla gelir. */
async function startPlay(page, style, sectionLabel, nextQuestions) {
  questions = nextQuestions;
  await openPlay(page, style);
  await pickRow(page, sectionLabel, 0);
  await page.waitForSelector("#game-map svg");
  await sleep(1400);
  await closeHints(page);
  await sleep(300);
}

/** Sorulan yer: üst çubuktaki başlık, arayüz dilindeki adlarla eşleştirilir. */
function askedReader(country) {
  const byName = new Map(placeIds(country).map((id) => [game.locationName(country, id), id]));
  return async (page) => {
    const asked = await page.evaluate(() => document.querySelector("h1")?.textContent?.trim() ?? "");
    const id = byName.get(asked);
    if (!id) throw new Error(`Sorulan yer tanınmadı: "${asked}"`);
    return id;
  };
}

async function capture(browser, key) {
  const takim = TAKIMLAR[key];
  const { country, locale } = takim;
  i18n.applyLocale(locale);
  const { setup, home: homeText } = i18n.messages();
  dir = path.join(HAM, key);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  console.log(key);

  const ids = placeIds(country);
  const tapIds = [...new Set([...DOKUN[country].filter((id) => ids.includes(id)), ...ids])].slice(0, 10);
  const neighborIds = tapIds.filter((id) => country === "turkey" || (PACKS[country].neighbors[id] ?? []).length > 0);
  locationStats = [tapIds[6], tapIds[3], tapIds[8]].map((id, index) => ({
    location_id: id,
    asked: [412, 398, 455][index],
    wrong: [158, 131, 109][index],
    wrong_rate: [0.38, 0.33, 0.24][index],
    most_confused_with: tapIds[index],
    confused_count: [64, 41, 37][index],
  }));
  const countryLabel = setup.maps[country];
  const worldLabel = setup.maps.world;

  // Her takım kendi tarayıcı oturumunda: önceki takımın kayıtları (ev ülkesi, soru biçimi) taşınmasın.
  const context = await browser.createBrowserContext();
  const page = await openPage(context, takim);
  await home(page);
  await sleep(2600); // canlı harita birkaç parçayı yeşile boyasın
  await shot(page, "01-ana");

  await openPlay(page, "tap");
  await shot(page, "05-modlar");
  await page.click(`[aria-label="${setup.changeCountry}"]`);
  await sleep(500);
  await shot(page, "08-ulkeler");

  // Haritaya dokun: üç doğru cevap, seri rozeti ve doğru yerin canlı tepkisi; tur sonunda sonuç ekranı.
  await startPlay(page, "tap", countryLabel, tapIds);
  const readAsked = askedReader(country);
  for (let index = 0; index < 10; index += 1) {
    await answer(page, placeSelector(country, await readAsked(page)));
    if (index === 2) {
      await sleep(500);
      await shot(page, "02-dokun");
    }
    await sleep(index === 2 ? 2900 : 3400);
  }
  await sleep(1300);
  await shot(page, "06-sonuc");

  await startPlay(page, "choose", worldLabel, SIKLI);
  await sleep(600);
  await shot(page, "03-sikli");

  await startPlay(page, "neighbors", countryLabel, neighborIds);
  await sleep(600);
  await shot(page, "04-komsuluk");

  if (country === "turkey") {
    await page.goto(`${BASE}/ilceler`, { waitUntil: "networkidle0" });
    await sleep(1200);
    const ankara = game.locationName("turkey", "6");
    await page.evaluate((name) => [...document.querySelectorAll("button, a")].find((element) => element.textContent?.includes(name))?.click(), ankara);
    await page.waitForSelector(".puzzle-map svg");
    await sleep(800);
    const districts = DISTRICTS[6].map(([id, name]) => ({ id, name }));
    await placePieces(page, districts.filter((_, index) => index % 2 === 0).slice(0, 11));
  } else {
    await page.goto(`${BASE}/bolgeler?ulke=${country}`, { waitUntil: "networkidle0" });
    await page.waitForSelector(".puzzle-map svg");
    await sleep(1000);
    const pieces = tapIds.slice(0, Math.min(9, Math.ceil(ids.length * 0.55)));
    await placePieces(page, pieces.map((id) => ({ id, name: game.locationName(country, id) })));
  }
  await sleep(700);
  await shot(page, "07-tamamla");

  await home(page);
  await page.evaluate((note) => [...document.querySelectorAll("button")].find((button) => button.textContent?.includes(note))?.click(), homeText.tileNotes.friends);
  await sleep(900);
  await shot(page, "09-arkadaslar");

  await home(page);
  const dailyPrefix = homeText.dailyAria(0, 5, 0).slice(0, 6);
  await page.evaluate((prefix) => [...document.querySelectorAll("button[aria-label]")].find((button) => button.getAttribute("aria-label").startsWith(prefix))?.click(), dailyPrefix);
  await sleep(1200);
  await shot(page, "10-gunluk");
  await context.close();
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--lang=tr-TR", "--hide-scrollbars"] });
try {
  const keys = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(TAKIMLAR);
  for (const key of keys) {
    if (!TAKIMLAR[key]) throw new Error(`Bilinmeyen takım: ${key} (${Object.keys(TAKIMLAR).join(", ")})`);
    await capture(browser, key);
  }
} finally {
  await browser.close();
  server.close();
}
