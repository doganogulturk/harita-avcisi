import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DuelGame } from "@/app/components/duel/DuelGame";
import { ModePicker } from "@/app/components/duel/DuelParts";
import { boardIdOf, previewPromptFor } from "@/app/components/intro/DuelSetup";
import { gameInfo } from "@/app/components/intro/games";
import { boardIdsOf, SetupShell } from "@/app/components/intro/SetupParts";
import { PACK_PREVIEW } from "@/app/components/MapDemo";
import { DUEL_MODES, duelModeLabel, variantFor, type DuelState } from "@/lib/duel";
import { BOARDS, type BoardId, type BoardVariant, type GameMode } from "@/lib/game";
import { PACK_IDS, packPlaces, PACKS } from "@/lib/packs";

const flat = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

describe("düello ve odanın modları", () => {
  it("her haritanın modları Oyna'daki modlarla aynı", () => {
    expect(DUEL_MODES.map((group) => group.mode).sort()).toEqual(["turkey", "world", ...PACK_IDS].sort());
    for (const { mode, options } of DUEL_MODES) {
      expect(options.map((option) => option.variant), mode).toEqual(BOARDS.filter((board) => board.mode === mode).map((board) => board.variant));
      for (const { variant, label } of options) expect(label, `${mode} ${variant}`).toBeTruthy();
    }
  });

  it("başka haritaya geçince tür korunur; o haritada yoksa ilk mod seçilir", () => {
    expect(variantFor("br", "codes")).toBe("codes");
    expect(variantFor("jp", "codes")).toBe("normal");
    expect(variantFor("es", "capitals")).toBe("normal");
    expect(variantFor("fr", "plates")).toBe("normal");
    expect(variantFor("de", "capitals")).toBe("capitals");
    expect(variantFor("world", "codes")).toBe("hard");
  });

  it("etiket ülkeyi ve modu yazar", () => {
    expect(duelModeLabel("us", "normal")).toBe("ABD · Eyalet");
    expect(duelModeLabel("fr", "codes")).toBe("Fransa · Numara");
    expect(duelModeLabel("jp", "capitals")).toBe("Japonya · Merkez");
  });

  it("mod karosunun kimliği ve önizlemenin sorusu ülke paketinde de doğru", () => {
    expect(boardIdOf("fr", "codes")).toBe("fr-codes");
    expect(boardIdOf("es", "normal")).toBe("es");
    expect(previewPromptFor("fr", "codes")).toBe("code");
    expect(previewPromptFor("de", "capitals")).toBe("capital");
    expect(previewPromptFor("es", "normal")).toBe("name");
  });

  it("önizlemenin yerleri paketin listesinde ve haritasında var, tekrarsız", () => {
    for (const pack of PACK_IDS) {
      const known = new Set(packPlaces(pack).map((place) => place.id));
      const markup = readFileSync(new URL(`../public/maps/${pack}.svg`, import.meta.url), "utf8");
      expect(new Set(PACK_PREVIEW[pack]).size, pack).toBe(PACK_PREVIEW[pack].length);
      for (const id of PACK_PREVIEW[pack]) {
        expect(known.has(id), `${pack} ${id}`).toBe(true);
        expect(markup, `${pack} ${id}`).toContain(`data-loc="${id}"`);
      }
    }
  });
});

describe("düello ve oda kurulumu", () => {
  const render = (board: BoardId) =>
    renderToStaticMarkup(
      createElement(SetupShell, {
        game: gameInfo("duel"),
        board,
        onBoardChange: () => {},
        previewPrompt: "name",
        onBack: () => {},
        actionLabel: "Kur",
        isActionDisabled: false,
        onAction: () => {},
      }),
    );
  const checked = (html: string) => [...html.matchAll(/<button[^>]*aria-checked="true"[^>]*>(.*?)<\/button>/g)].map((match) => flat(match[1]));

  it("seçili ülkenin ve Dünya'nın modları ayrı gruplarda durur; tek seçim vardır", () => {
    for (const country of ["turkey", ...PACK_IDS] as GameMode[]) {
      const html = render(boardIdsOf(country)[0]);
      expect((html.match(/role="radiogroup"/g) ?? []).length, country).toBe(2);
      expect((html.match(/role="radio"/g) ?? []).length, country).toBe(boardIdsOf(country).length + 3);
      expect(checked(html).length, country).toBe(1);
    }
  });

  it("ülkenin kod modunda karoda örnek kod, notta ne sorulduğu yazar", () => {
    const html = render("br-codes");
    expect(flat(html)).toContain("Brezilya");
    expect(checked(html)[0]).toContain("Kısaltmalar");
    expect(html).toContain(PACKS.br.sample.toUpperCase());
  });

  it("Dünya seçiliyken ülke bölümü ev ülkesini gösterir", () => {
    const text = flat(render("world-flags"));
    expect(text).toContain("Türkiye");
    expect(text).toContain("Plakalar");
  });
});

describe("başka modla rövanş", () => {
  it("bitmiş düellonun ülkesi ve Dünya sunulur", () => {
    const text = flat(renderToStaticMarkup(createElement(ModePicker, { mode: "mx", variant: "capitals", onChange: () => {} })));
    expect(text).toContain("Meksika");
    expect(text).toContain("Dünya");
    expect(text).not.toContain("Plaka");
  });
});

describe("düelloda ülke paketi sorusu", () => {
  const duel = (mode: GameMode, variant: BoardVariant, location: string, isEnded: boolean): DuelState => {
    const player = { score: 0, ready: true, online: true, avatar: null };
    const start = "2026-12-23T10:00:00Z";
    return {
      code: "ABCDE",
      game_mode: mode,
      variant,
      rule: "snatch",
      status: "playing",
      me: "host",
      host: { ...player, id: "a", name: "Ayşe" },
      guest: { ...player, id: "b", name: "Burak" },
      question_index: 0,
      question_started_at: start,
      question_ended_at: isEnded ? "2026-12-23T10:00:05Z" : null,
      questions: [{ position: 0, location }],
      answers: [],
      server_now: start,
      winner_id: null,
      finish_reason: null,
      rematch: null,
      series: { host_wins: 0, guest_wins: 0 },
    };
  };
  const header = (mode: GameMode, variant: BoardVariant, location: string, isEnded = false) =>
    flat(renderToStaticMarkup(createElement(DuelGame, { state: duel(mode, variant, location, isEnded), serverNow: () => Date.parse("2026-12-23T10:00:02Z"), onAnswer: () => {}, onExit: () => {} })));

  it("kod ve merkez turunda yerin adı cevaptan önce görünmez", () => {
    expect(header("fr", "codes", "57")).toContain("57");
    expect(header("fr", "codes", "57")).not.toContain("Moselle");
    expect(header("de", "capitals", "mv")).toContain("Schwerin");
    expect(header("de", "capitals", "mv")).not.toContain("Mecklenburg");
  });

  it("soru bitince yerin adı da yazar", () => {
    expect(header("fr", "codes", "57", true)).toContain("Moselle");
    expect(header("de", "capitals", "mv", true)).toContain("Mecklenburg");
  });

  it("ad turunda yerin adı sorulur", () => {
    expect(header("es", "normal", "m")).toContain("Madrid");
  });
});
