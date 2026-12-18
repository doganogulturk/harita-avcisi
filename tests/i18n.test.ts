import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { BADGE_GROUPS, BADGES } from "@/lib/badges";
import { duelModeLabel, locationLabel } from "@/lib/duel";
import { BOARDS, choiceLabel, locationName, worldChoice } from "@/lib/game";
import { applyLocale, LOCALES, localeFromLanguage } from "@/lib/i18n";
import { de } from "@/lib/i18n/de";
import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";
import { fr } from "@/lib/i18n/fr";
import { it as italian } from "@/lib/i18n/it";
import { ja } from "@/lib/i18n/ja";
import { LOCALE_PLACES } from "@/lib/i18n/places";
import { CAPITALS_EN, COUNTRY_NAMES_EN } from "@/lib/i18n/places-en";
import { pt } from "@/lib/i18n/pt";
import { SERVER_TEXTS, serverMessage } from "@/lib/i18n/server-messages";
import { tr } from "@/lib/i18n/tr";
import { CAPITALS, capitalOf } from "@/lib/world-capitals";
import { countries } from "@/lib/world-countries";

/** Sözlüğün yaprak anahtarları ("game.finish" gibi); iki dilde aynı olmalı. */
function keysOf(value: object, prefix = ""): string[] {
  return Object.entries(value).flatMap(([key, child]) =>
    child && typeof child === "object" && !Array.isArray(child) ? keysOf(child, `${prefix}${key}.`) : [`${prefix}${key}`],
  );
}

afterEach(() => applyLocale("tr"));

describe("sözlükler", () => {
  it("bütün sözlükler Türkçeyle aynı anahtarlara sahip", () => {
    for (const [locale, dictionary] of Object.entries({ en, de, fr, it: italian, es, pt, ja })) {
      expect(keysOf(dictionary).sort(), locale).toEqual(keysOf(tr).sort());
    }
  });

  it("yeni diller İngilizceyi kopyalamıyor", () => {
    for (const dictionary of [de, fr, italian, es, pt, ja]) {
      expect(dictionary.game.finish).not.toBe(en.game.finish);
      expect(dictionary.profileHub.language).not.toBe(en.profileHub.language);
      expect(dictionary.legal.englishOnly).not.toBe("");
    }
  });

  it("cihaz dilinden arayüz dili", () => {
    expect(localeFromLanguage("de-AT")).toBe("de");
    expect(localeFromLanguage("pt-PT")).toBe("pt");
    expect(localeFromLanguage("ja_JP")).toBe("ja");
    expect(localeFromLanguage("tr")).toBe("tr");
    expect(localeFromLanguage("nl-NL")).toBe("en");
    expect(LOCALES).toHaveLength(8);
  });

  it("her ülkenin ve başkentin İngilizce adı var", () => {
    for (const country of countries) expect(COUNTRY_NAMES_EN[country.code], country.code).toBeTruthy();
    expect(Object.keys(CAPITALS_EN).sort()).toEqual(Object.keys(CAPITALS).sort());
  });
});

describe("dil değişimi", () => {
  it("yer, başkent ve sıralama adları arayüz dilini izler", () => {
    expect(locationName("world", "de")).toBe("Almanya");
    expect(capitalOf("cn")).toBe("Pekin");
    applyLocale("en");
    expect(locationName("world", "de")).toBe("Germany");
    expect(capitalOf("cn")).toBe("Beijing");
    expect(capitalOf("il")).toBeUndefined();
    // İl adları özel isimdir, çevrilmez.
    expect(locationName("turkey", "34")).toBe("İstanbul");
    expect(BOARDS.slice(0, 8).map((board) => board.label)).toEqual(["Türkiye", "Plates", "World", "Flags", "Capitals", "USA", "USA · Abbreviations", "USA · Capitals"]);
    expect(BOARDS.filter((board) => board.mode === "fr").map((board) => board.label)).toEqual(["France", "France · Numbers", "France · Prefectures"]);
    expect(BOARDS.filter((board) => board.mode === "es").map((board) => board.label)).toEqual(["Spain"]);
    // Eyalet adları İngilizcede yerel adıdır, Türkçede Türkçe yazılışıdır.
    expect(locationName("us", "ca")).toBe("California");
    applyLocale("tr");
    expect(locationName("us", "ca")).toBe("Kaliforniya");
    expect(BOARDS.filter((board) => board.mode === "us").map((board) => board.label)).toEqual(["ABD", "ABD · Kısaltma", "ABD · Başkent"]);
    expect(BOARDS.filter((board) => board.mode === "jp").map((board) => board.label)).toEqual(["Japonya", "Japonya · Merkez"]);
    expect(locationName("de", "by")).toBe("Bavyera");
  });

  it("tur ve düello etiketleri İngilizce", () => {
    applyLocale("en");
    expect(choiceLabel(worldChoice("practice", "asia", "capital"))).toBe("Practice · Asia · Capitals");
    expect(choiceLabel({ ...worldChoice("ranked", "all", "flag"), daily: true })).toBe("Daily challenge · Flags");
    expect(duelModeLabel("world", "capitals")).toBe("World · Capitals");
    expect(locationLabel("world", "capitals", "au")).toBe("Canberra · Australia");
  });

  it("rozetler ve paylaşım metni İngilizce", () => {
    applyLocale("en");
    expect(BADGES.find((badge) => badge.id === "perfect_capitals")?.title).toBe("10/10 in Capitals");
    expect(BADGE_GROUPS[0].title).toBe("Day streak");
    expect(en.result.shareRanked("World", 9, 10, "00:48")).toBe(
      "I scored 9/10 in a World round on Harita Avcısı in 00:48. Can you beat it?",
    );
  });
});

describe("diğer dillerde yer adları", () => {
  it("ülke, başkent ve bölge adları arayüz dilinde", () => {
    applyLocale("de");
    expect(locationName("world", "de")).toBe("Deutschland");
    expect(locationName("us", "ca")).toBe("Kalifornien");
    expect(capitalOf("cn")).toBe("Peking");
    applyLocale("fr");
    expect(locationName("de", "by")).toBe("Bavière");
    applyLocale("ja");
    expect(locationName("world", "jp")).toBe("日本");
    expect(locationName("de", "by")).toBe("バイエルン州");
    // Paketin kendi dilindeki arayüzde yerel ad kullanılır.
    expect(locationName("jp", "45")).toBe("宮崎県");
  });

  it("Japoncada 81 ilin hepsinin adı var; Latin harfli dillerde il adı Türkçe kalır", () => {
    expect(Object.keys(LOCALE_PLACES.ja?.provinces ?? {})).toHaveLength(81);
    applyLocale("ja");
    expect(locationName("turkey", "34")).toBe("イスタンブール");
    applyLocale("de");
    expect(locationName("turkey", "34")).toBe("İstanbul");
  });

  it("mod karoları ve sayılar her dilde", () => {
    applyLocale("ja");
    expect(BOARDS.filter((board) => board.mode === "us").map((board) => board.label)).toEqual(["アメリカ", "アメリカ · 略号", "アメリカ · 州都"]);
    expect(ja.packs.jp.puzzle.remaining(3)).toBe("残り3都道府県");
    applyLocale("fr");
    expect(BOARDS.filter((board) => board.mode === "fr").map((board) => board.label)).toEqual(["France", "France · Numéros", "France · Préfectures"]);
    expect(fr.packs.us.puzzle.remaining(1)).toBe("Encore 1 État");
    expect(fr.packs.it.puzzle.remaining(2)).toBe("Encore 2 provinces");
    expect(de.packs.de.tileCounts.name(16)).toBe("16 Bundesländer");
    expect(italian.packs.fr.puzzle.remaining(1)).toBe("Manca 1 dipartimento");
    expect(es.packs.mx.pool(32)).toBe("Las preguntas salen de los 32 estados.");
    expect(pt.packs.it.pool(107)).toBe("As perguntas saem de todas as 107 províncias.");
  });
});

describe("sunucu mesajları", () => {
  const schema = readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8");
  // raise exception mesajları ve oda katılım notları; "%" yerine örnek bir değer konur.
  const serverTexts = [
    ...[...schema.matchAll(/raise exception '([^']+)'/g)].map((match) => match[1]),
    ...[...schema.matchAll(/room_state\(v_room\.id, '([^']+)'\)/g)].map((match) => match[1]),
  ].map((text) => text.replaceAll("%", "3"));

  it("her sunucu mesajının her dilde karşılığı var", () => {
    expect(serverTexts.length).toBeGreaterThan(30);
    for (const locale of LOCALES) {
      if (locale === "tr") continue;
      applyLocale(locale);
      for (const text of serverTexts) expect(serverMessage(text), `${locale}: ${text}`).not.toBe(SERVER_TEXTS[locale].generic);
    }
  });

  it("çevirilerin anahtarları İngilizceyle aynı", () => {
    for (const locale of LOCALES) {
      if (locale === "tr") continue;
      expect(Object.keys(SERVER_TEXTS[locale].exact).sort(), locale).toEqual(Object.keys(SERVER_TEXTS.en.exact).sort());
    }
  });

  it("Türkçe arayüzde mesaj olduğu gibi kalır", () => {
    expect(serverMessage("Oda dolu.")).toBe("Oda dolu.");
    applyLocale("en");
    expect(serverMessage("Oda dolu.")).toBe("The room is full.");
    expect(serverMessage("Aynı anda en fazla 3 açık odan olabilir.")).toBe("You can have at most 3 open rooms at a time.");
  });
});
