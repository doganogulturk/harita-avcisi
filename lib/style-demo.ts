import { locationName, type GameMode } from "@/lib/game";
import { messages } from "@/lib/i18n";
import type { AnswerStyle } from "@/lib/intro-preferences";
import { neighborIds } from "@/lib/neighbors";
import { isPackId } from "@/lib/packs";

/**
 * Demonun haritası: Oyna ve Antrenman'da gösterilen ülke (Türkiye ya da ev ülkesinin paketi). Dünya yalnızca tanıtımda (Guide),
 * ev ülkesi bilinmeyen oyuncuya gösterilir.
 */
export type DemoMap = GameMode;

/**
 * Bir sahnenin adımı. Her adım haritanın ve şıkların o anki hâlini tarif eder; adımlar sırayla oynar.
 * `marked`: turuncu işaretli yer (şıklı ve komşuluk sorusunun konusu). `correct`: yeşil yanan yer. `picked`: basılan şık.
 * `finger`: parmağın durduğu yer (dokunma sahnesi). `neighbors`: konunun komşuları kesik çizgiyle. `placed`: yerine oturmuş
 * parçalar (tamamlama sahnesi), yeşil.
 */
export type DemoStep = {
  ms: number;
  marked?: string;
  correct?: string;
  picked?: string;
  finger?: "start" | "target" | "tap";
  neighbors?: boolean;
  revealed?: boolean;
  placed?: string[];
};

/**
 * Bir soru biçiminin sahnesi: haritada hangi yerin sorulduğu, varsa dört şık ve adımlar. Haritanın görünümü `focus` yerlerini
 * kapsayacak biçimde yakınlaşır.
 */
export type DemoScene = { answer: string; subject?: string; options?: string[]; focus: string[]; steps: DemoStep[] };

/**
 * Her ülkenin sahnelerindeki yerler. Ölçü tanınırlık: o ülkede herkesin yerini bildiği yerler (İstanbul, Kaliforniya, Bavyera);
 * oyuncu tanıtımda bilmediği bir yerle karşılaşıp zor bir oyun sanmasın. Komşuluk şıklarında yalnız cevap konunun komşusudur
 * (tests/style-demo.test.ts denetler). Şıklar dar telefonda kesilmesin diye kısa adlar.
 */
type DemoPlaces = {
  /** Tanıtımın ilk ekranında oyuncunun kendisinin bulduğu yerler, sırayla. İlki en bilineni. */
  quiz: string[];
  /** Dokunma: bu yer sorulur, parmak ona gider. */
  tap: string;
  /** Şıklı: işaretli yer ve dört şık; `focus` yoksa yerin kendisi ve komşuları. */
  choose: { answer: string; options: string[]; focus?: string[] };
  /** Komşuluk: konu, cevap (konunun komşusu) ve dört şık. */
  neighbors: { subject: string; answer: string; options: string[] };
  /** Tamamlama: boş duran iki komşu parça; `piece` yerine oturur, `other` ikinci şıktır. */
  complete: { piece: string; other: string };
};

export const DEMO_PLACES: Record<DemoMap, DemoPlaces> = {
  // İstanbul; İzmir; Antalya; Ankara'nın komşusu Konya; Adana (Mersin'le).
  turkey: {
    quiz: ["34", "35", "7", "6", "61"],
    tap: "35",
    choose: { answer: "7", options: ["48", "7", "33", "1"] },
    neighbors: { subject: "6", answer: "42", options: ["16", "42", "35", "61"] },
    complete: { piece: "1", other: "33" },
  },
  // Kaliforniya; Teksas; Florida; Kaliforniya'nın komşusu Nevada; Kolorado (Utah'la).
  us: {
    quiz: ["ca", "tx", "fl", "ny", "nv"],
    tap: "tx",
    choose: { answer: "fl", options: ["tx", "fl", "ny", "nv"] },
    neighbors: { subject: "ca", answer: "nv", options: ["fl", "nv", "tx", "ny"] },
    complete: { piece: "co", other: "ut" },
  },
  // Finistère (Paris haritada dokunulamayacak kadar küçük); Nord; Vendée; Gironde'un komşusu Landes; Savoie (Isère'le).
  fr: {
    quiz: ["29", "33", "59", "83", "73"],
    tap: "59",
    choose: { answer: "85", options: ["24", "85", "83", "73"] },
    neighbors: { subject: "33", answer: "40", options: ["59", "40", "73", "83"] },
    complete: { piece: "73", other: "38" },
  },
  // Bavyera; Hamburg; Saksonya; Bavyera'nın komşusu Hessen; Hessen (Bavyera'yla).
  de: {
    quiz: ["by", "hh", "sn", "he", "be"],
    tap: "hh",
    choose: { answer: "sn", options: ["be", "sn", "hh", "by"] },
    neighbors: { subject: "by", answer: "he", options: ["hb", "he", "hh", "be"] },
    complete: { piece: "he", other: "by" },
  },
  // Roma; Napoli; Palermo; Floransa'nın komşusu Pisa; Venedik (Padova'yla).
  it: {
    quiz: ["rm", "to", "pa", "na", "ve"],
    tap: "na",
    choose: { answer: "pa", options: ["ba", "pa", "to", "ge"] },
    neighbors: { subject: "fi", answer: "pi", options: ["to", "pi", "na", "ba"] },
    complete: { piece: "ve", other: "pd" },
  },
  // Madrid; Barselona; Sevilla; Madrid'in komşusu Toledo; Granada (Málaga'yla).
  es: {
    quiz: ["m", "b", "se", "v", "z"],
    tap: "b",
    choose: { answer: "se", options: ["mu", "se", "ma", "z"] },
    neighbors: { subject: "m", answer: "to", options: ["b", "to", "se", "v"] },
    complete: { piece: "gr", other: "ma" },
  },
  // Yucatán; Jalisco; Chihuahua; Quintana Roo'nun (Cancún) komşusu Yucatán; Oaxaca (Puebla'yla).
  mx: {
    quiz: ["yuc", "jal", "ver", "chh", "oax"],
    tap: "jal",
    choose: { answer: "chh", options: ["son", "chh", "sin", "oax"] },
    neighbors: { subject: "roo", answer: "yuc", options: ["jal", "yuc", "son", "ver"] },
    complete: { piece: "oax", other: "pue" },
  },
  // São Paulo; Amazonas; Bahia; São Paulo'nun komşusu Paraná; Ceará (Piauí'yle).
  br: {
    quiz: ["sp", "am", "ba", "mg", "rj"],
    tap: "am",
    choose: { answer: "ba", options: ["pa", "ba", "ce", "am"] },
    neighbors: { subject: "sp", answer: "pr", options: ["ba", "pr", "am", "ce"] },
    complete: { piece: "ce", other: "pi" },
  },
  // Hokkaido (Tokyo'nun sınırı güneydeki adaları da kapsıyor, harita çok uzaklaşırdı); Kyoto; Hiroshima; Osaka'nın komşusu
  // Nara; Shizuoka (Aichi'yle).
  jp: {
    quiz: ["01", "26", "27", "34", "42"],
    tap: "26",
    choose: { answer: "34", options: ["40", "34", "42", "27"] },
    neighbors: { subject: "27", answer: "29", options: ["40", "29", "47", "01"] },
    complete: { piece: "22", other: "23" },
  },
  // İtalya; Hindistan; Brezilya; İspanya'nın komşusu Portekiz; Mısır (Libya'yla).
  world: {
    quiz: ["it", "br", "au", "jp", "eg"],
    tap: "in",
    choose: { answer: "br", options: ["pe", "br", "mx", "cl"] },
    neighbors: { subject: "es", answer: "pt", options: ["it", "pt", "eg", "jp"] },
    complete: { piece: "eg", other: "ly" },
  },
};

/**
 * Şıktaki ad. Japoncada bölüm eki (州, 県) atılır: soru zaten "これはどの州？" der ve ekli ad dar şıkka sığmaz. Japonya'nın
 * 都・道・府'u kalır (北海道 → 北海 olmasın).
 */
export function demoOptionName(name: string): string {
  return name.replace(/(?<=..)[州県]$/, "");
}

/**
 * Sorunun yazısı: dokunmada "Ankara nerede?", şıklıda "Bu hangi il?"; cevapta "✓ Konya". Komşulukta soru ("Hangisi Ankara ile
 * komşudur?") cevaptan sonra da kalır: cevap şıkta ve haritada yeşil yanar, soru satırı sahnenin sonuna kadar neyin sorulduğunu söyler.
 */
export function demoQuestion(map: DemoMap, style: AnswerStyle, scene: DemoScene, isRevealed: boolean): string {
  const { countries, demo, game, packs, provinces } = messages();
  if (style === "complete" && !isRevealed) return isPackId(map) ? packs[map].puzzle.whichName : map === "world" ? countries.whichName : provinces.whichName;
  if (style === "neighbors") return demo.neighborQuestion(locationName(map, scene.subject ?? ""));
  if (isRevealed) return `✓ ${locationName(map, scene.answer)}`;
  if (style === "tap") return demo.where(locationName(map, scene.answer));
  return isPackId(map) ? packs[map].marked.name : game.markedPrompt[map];
}

/** Ülkenin dört sahnesi; adımlar her ülkede aynıdır. */
export function demoScenes(map: DemoMap): Record<AnswerStyle, DemoScene> {
  const { tap, choose, neighbors, complete } = DEMO_PLACES[map];
  const { piece, other } = complete;
  const around = neighborIds(map, piece);
  const placed = around.filter((id) => id !== other);
  return {
    // Yer sorulur, parmak haritada ona gider ve dokunur, yer yeşil yanar.
    tap: {
      answer: tap,
      focus: [tap, ...neighborIds(map, tap)],
      steps: [
        { ms: 900, finger: "start" },
        { ms: 800, finger: "target" },
        { ms: 1800, finger: "tap", correct: tap, revealed: true },
      ],
    },
    // Yer işaretlenir, dört şıktan o seçilir ve yeşil yanar.
    choose: {
      answer: choose.answer,
      options: choose.options,
      focus: choose.focus ?? [choose.answer, ...neighborIds(map, choose.answer)],
      steps: [
        { ms: 1300, marked: choose.answer },
        { ms: 500, marked: choose.answer, picked: choose.answer },
        { ms: 1800, correct: choose.answer, picked: choose.answer, revealed: true },
      ],
    },
    // Konu işaretlenir, "Hangisi X ile komşudur?" sorulur, komşu seçilir ve yeşil yanar; sonra konunun bütün komşuları kesik
    // çizgiyle belirir.
    neighbors: {
      answer: neighbors.answer,
      subject: neighbors.subject,
      options: neighbors.options,
      focus: [neighbors.subject, ...neighborIds(map, neighbors.subject)],
      steps: [
        { ms: 1600, marked: neighbors.subject },
        { ms: 500, marked: neighbors.subject, picked: neighbors.answer },
        { ms: 1000, marked: neighbors.subject, correct: neighbors.answer, picked: neighbors.answer, revealed: true },
        { ms: 2200, marked: neighbors.subject, correct: neighbors.answer, picked: neighbors.answer, revealed: true, neighbors: true },
      ],
    },
    // Haritayı tamamla: çevredeki parçalar yerinde (yeşil), iki parça boş. Parmak boş parçaya dokunur, aşağıdaki adlardan onunki
    // seçilir, parça yeşile döner.
    complete: {
      answer: piece,
      options: [other, piece],
      focus: [piece, ...around],
      steps: [
        { ms: 1000, finger: "start", placed },
        { ms: 800, finger: "target", placed },
        { ms: 700, finger: "tap", marked: piece, placed },
        { ms: 600, marked: piece, picked: piece, placed },
        { ms: 1800, correct: piece, picked: piece, revealed: true, placed },
      ],
    },
  };
}
