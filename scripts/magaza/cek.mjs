// App Store iPhone slaytlarının ham ekranlarını çeker: node scripts/magaza/cek.mjs [tr|en] (önce npm run build)
//
// capture-store-screenshots.mjs'in yolu: derlenmiş site (out/) yerelde sunulur, Chrome (puppeteer-core) ile gezilir,
// Supabase'e giden istekler uydurma verilerle yanıtlanır, dış adresler kesilir. Canlı veritabanına bir şey yazılmaz,
// gerçek oyuncuların adı görünmez. Bütün ekranlar dikey; telefonun durum çubuğu ciz.py'de çizildiği için görünüm
// 402 × 820 (iPhone 6,3" ekranından durum çubuğu payı çıkarılmış), 3x: 1206 × 2460.
//
// Çıktı: release/app-store/slayt/ham/<dil>/<ekran>.png; sıra ve başlıklar scripts/magaza/metinler.py'de.

import { createServer } from "node:http";
import { mkdir, readFile, rm, stat } from "node:fs/promises";
import path from "node:path";
import puppeteer from "puppeteer-core";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const OUT_DIR = path.join(ROOT, "out");
const HAM = path.join(ROOT, "release", "app-store", "slayt", "ham");
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORT = 4175;
const BASE = `http://localhost:${PORT}`;
const VIEWPORT = { width: 402, height: 820, deviceScaleFactor: 3, isMobile: true, hasTouch: true };

const env = await readFile(path.join(ROOT, ".env.local"), "utf8");
const SUPABASE_URL = env.match(/NEXT_PUBLIC_SUPABASE_URL=(\S+)/)?.[1];
if (!SUPABASE_URL) throw new Error(".env.local içinde NEXT_PUBLIC_SUPABASE_URL yok.");
const PROJECT_REF = new URL(SUPABASE_URL).hostname.split(".")[0];

const PLAYER = { tr: "Ayşe", en: "Emma" };
const PLAYER_ID = "00000000-0000-4000-8000-000000000001";

/** Sunucunun seçtiği sorular (start_ranked_round), her ekran için ayrı: iller plaka, ülkeler kod. */
const QUESTIONS = {
  iller: ["6", "34", "35", "7", "1", "25", "61", "16", "27", "42"], // girişsiz turda kullanılmayabilir
  ulkeler: ["it", "fr", "es", "de", "pl", "gr", "se", "no", "pt", "ro"],
  sikli: ["is", "it", "jp", "eg", "ar", "ca", "in", "au", "mx", "ke"],
  komsuluk: ["25", "6", "35", "34", "7", "1", "61", "16", "27", "42"],
};

const LABELS = {
  tr: { play: "Oyna", friends: "Arkadaşlarla", daily: "Günün", europe: "Avrupa", ankara: "Ankara" },
  en: { play: "Play", friends: "With friends", daily: "Daily", europe: "Europe", ankara: "Ankara" },
};

/** Haritayı tamamla ekranlarında yerleştirilmiş görünen ülkeler. */
const EUROPE_PLACED = ["de", "fr", "es", "it", "pl", "gb", "se", "no", "fi", "tr", "gr", "ro", "ua", "pt", "ie", "at"];

const sourceText = (file) => readFile(path.join(ROOT, file), "utf8");
const PROVINCE_PLATES = Object.fromEntries([...(await sourceText("lib/turkish-plates.ts")).matchAll(/city: "([^"]+)", plate: (\d+)/g)].map(([, name, plate]) => [name, plate]));
const COUNTRY_NAMES = {
  tr: Object.fromEntries([...(await sourceText("lib/world-countries.ts")).matchAll(/code: "(\w+)", name: "([^"]+)"/g)].map(([, code, name]) => [code, name])),
  en: Object.fromEntries([...(await sourceText("lib/i18n/places-en.ts")).split("export const")[1].matchAll(/^ {2}(\w+): "([^"]+)"/gm)].map(([, code, name]) => [code, name])),
};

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

// --- Uydurma sunucu yanıtları ---
let questions = QUESTIONS.iller;
function mockSupabase(locale, requestUrl, method) {
  const url = new URL(requestUrl);
  const route = url.pathname;
  if (route === "/auth/v1/user") return { id: PLAYER_ID, aud: "authenticated", role: "authenticated", app_metadata: { provider: "anonymous" }, user_metadata: { display_name: PLAYER[locale] } };
  if (route.endsWith("/rpc/start_ranked_round")) return { round_id: "00000000-0000-4000-8000-0000000000aa", questions };
  if (route.endsWith("/rpc/my_daily")) return { day: "2026-12-14", streak: 6, started: [], results: [] };
  if (route.endsWith("/rpc/my_badges")) return [];
  if (route.includes("/rpc/")) return null;
  if (route.endsWith("/location_stats")) return LOCATION_STATS;
  if (method === "GET") return [];
  return null;
}
/** Sonuç ekranındaki "En çok yanlış yapılanlar": turun illerinden üçü (plaka). */
const LOCATION_STATS = [
  { location_id: "61", asked: 412, wrong: 158, wrong_rate: 0.38, most_confused_with: "53", confused_count: 64 },
  { location_id: "27", asked: 398, wrong: 131, wrong_rate: 0.33, most_confused_with: "63", confused_count: 41 },
  { location_id: "7", asked: 455, wrong: 109, wrong_rate: 0.24, most_confused_with: "48", confused_count: 37 },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function openPage(browser, locale) {
  const page = await browser.newPage();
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
        body: JSON.stringify(mockSupabase(locale, url, request.method())),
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
    user: { id: PLAYER_ID, aud: "authenticated", role: "authenticated", app_metadata: { provider: "anonymous" }, user_metadata: { display_name: PLAYER[locale] } },
  };
  await page.evaluateOnNewDocument(
    (values) => {
      for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
    },
    {
      "harita-avcisi:locale": locale,
      "harita-avcisi:guide-seen": "1",
      "harita-avcisi:play-tips-seen": "1",
      "harita-avcisi:district-sort": "name",
      [`sb-${PROJECT_REF}-auth-token`]: JSON.stringify(session),
    },
  );
  return page;
}

/**
 * Görünür metni ya da ekran okuyucu adı verilen metinle başlayan (ya da `~` önekiyle: içeren) tuşa basar.
 * Baştaki simge ve "Yeni" rozeti sayılmaz.
 */
async function clickText(page, text) {
  const clicked = await page.evaluate((wanted) => {
    const contains = wanted.startsWith("~");
    const needle = wanted.replace(/^~/, "").toLocaleLowerCase("tr");
    const target = [...document.querySelectorAll("button, a")].find((element) => {
      const label = (element.getAttribute("aria-label") ?? element.textContent ?? "").replace(/^[^\p{L}\p{N}]+/u, "").replace(/^(Yeni|New)(?=\p{Lu})/u, "").trim().toLocaleLowerCase("tr");
      return contains ? label.includes(needle) : label.startsWith(needle);
    });
    target?.click();
    return Boolean(target);
  }, text);
  if (!clicked) throw new Error(`"${text}" tuşu bulunamadı.`);
}

/** Yan çevirme ipucunu ve benzeri kapatılabilir ipuçlarını kapatır. */
async function closeHints(page) {
  await page.evaluate(() => {
    for (const button of document.querySelectorAll('button[aria-label="İpucunu kapat"], button[aria-label="Close tip"]')) button.click();
  });
}

/** Haritada bir yere klavyeyle (odak + Enter) cevap verir; dokunmatik ölçümlerden bağımsız. */
async function answer(page, selector) {
  await page.evaluate((query) => document.querySelector(query)?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })), selector);
}

/** Haritayı tamamla: verilen parçaları haritada seçip adlarına dokunarak yerleştirir. */
async function placePieces(page, pieces) {
  for (const { id, name } of pieces) {
    await answer(page, `.puzzle-map path[id="${id}"]`);
    await sleep(60);
    await page.evaluate((wanted) => [...document.querySelectorAll("section button")].find((button) => button.textContent?.trim() === wanted)?.click(), name);
    await sleep(140);
  }
}

let dir = "";
async function shot(page, name) {
  await page.screenshot({ path: path.join(dir, `${name}.png`) });
  console.log(`  ${path.relative(ROOT, path.join(dir, `${name}.png`))}`);
}

/** Oyna → soru biçimi → tahta; sorular QUESTIONS[key] sırasıyla gelir. */
async function startPlay(page, locale, key, style, board) {
  questions = QUESTIONS[key];
  await page.goto(`${BASE}/`, { waitUntil: "networkidle0" });
  await sleep(3200);
  await clickText(page, LABELS[locale].play);
  await sleep(900);
  if (style) {
    await clickText(page, `~${style}`);
    await sleep(500);
  }
  await clickText(page, `~${board}`);
  await page.waitForSelector("#game-map svg");
  await sleep(1400);
  await closeHints(page);
  await sleep(300);
}

async function capture(browser, locale) {
  dir = path.join(HAM, locale);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const labels = LABELS[locale];
  const choices = { tr: { sikli: "Şıklı", komsuluk: "Komşuluk", iller: "İller81", ulkeler: "Ülkeler179" }, en: { sikli: "Multiple", komsuluk: "Neighbo", iller: "Provinces81", ulkeler: "Countries179" } }[locale];
  console.log(locale);

  const page = await openPage(browser, locale);
  await page.goto(`${BASE}/`, { waitUntil: "networkidle0" });
  await sleep(3200); // açılış animasyonu
  await shot(page, "01-ana");

  await clickText(page, labels.play);
  await sleep(900);
  await shot(page, "05-modlar");

  // Haritaya dokun: üç doğru cevap, seri rozeti ve doğru yerin canlı tepkisi.
  await startPlay(page, locale, "iller", null, choices.iller);
  // Sorular tarayıcıda seçilebilir (girişsiz tur); sorulan il üst çubuktaki başlıktan okunur.
  for (let index = 0; index < 10; index += 1) {
    const asked = await page.evaluate(() => document.querySelector("h1")?.textContent?.trim() ?? "");
    const plate = PROVINCE_PLATES[asked];
    if (!plate) throw new Error(`Sorulan il tanınmadı: "${asked}"`);
    await answer(page, `#game-map [data-plakakodu="${plate.padStart(2, "0")}"]`);
    if (index === 2) {
      await sleep(1000);
      await shot(page, "02-dokun");
    }
    await sleep(3400);
  }
  await sleep(1300);
  await shot(page, "06-sonuc");

  await startPlay(page, locale, "sikli", choices.sikli, choices.ulkeler);
  await sleep(600);
  await shot(page, "03-sikli");

  await startPlay(page, locale, "komsuluk", choices.komsuluk, choices.iller);
  await sleep(600);
  await shot(page, "04-komsuluk");

  await page.goto(`${BASE}/ulkeler`, { waitUntil: "networkidle0" });
  await sleep(800);
  await clickText(page, labels.europe);
  await page.waitForSelector(".puzzle-map svg");
  await sleep(800);
  await placePieces(page, EUROPE_PLACED.map((code) => ({ id: code, name: COUNTRY_NAMES[locale][code] })));
  await sleep(700);
  await shot(page, "07-tamamla");

  await page.goto(`${BASE}/ilceler`, { waitUntil: "networkidle0" });
  await sleep(1200);
  await clickText(page, labels.ankara);
  await page.waitForSelector(".puzzle-map svg");
  await sleep(800);
  const ankara = (await sourceText("lib/districts-data.ts")).match(/^ {2}6: \[(.*)\],$/m)?.[1] ?? "";
  const districts = [...ankara.matchAll(/\["(TUR\d+)", "([^"]+)"\]/g)].map(([, id, name]) => ({ id, name }));
  await placePieces(page, districts.filter((_, index) => index % 2 === 0).slice(0, 11));
  await sleep(700);
  await shot(page, "08-ilceler");

  await page.goto(`${BASE}/`, { waitUntil: "networkidle0" });
  await sleep(3200);
  await clickText(page, labels.friends);
  await sleep(900);
  await shot(page, "09-arkadaslar");

  await page.goto(`${BASE}/`, { waitUntil: "networkidle0" });
  await sleep(3200);
  await clickText(page, labels.daily);
  await sleep(1200);
  await shot(page, "10-gunluk");
  await page.close();
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--lang=tr-TR", "--hide-scrollbars"] });
try {
  for (const locale of process.argv.slice(2).length ? process.argv.slice(2) : ["tr", "en"]) await capture(browser, locale);
} finally {
  await browser.close();
  server.close();
}
