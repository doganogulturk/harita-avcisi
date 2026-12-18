import { locationName } from "@/lib/game";
import type { AnswerStyle } from "@/lib/intro-preferences";
import { neighborIds } from "@/lib/neighbors";
import type { PackId } from "@/lib/packs";

/** Demonun haritası: Oyna ve Antrenman'da gösterilen ülke (Türkiye ya da ev ülkesinin paketi). */
export type DemoMap = "turkey" | PackId;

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
 * Her ülkenin sahnelerindeki yerler. Tanınan, küçük haritada da görünecek kadar büyük yerler seçildi. Komşuluk şıklarında
 * yalnız cevap konunun komşusudur (tests/style-demo.test.ts denetler). Şıklar dar telefonda kesilmesin diye kısa adlar.
 */
type DemoPlaces = {
  /** Dokunma: bu yer sorulur, parmak ona gider. */
  tap: string;
  /** Şıklı: işaretli yer ve dört şık; `focus` yoksa yerin kendisi ve komşuları. */
  choose: { answer: string; options: string[]; focus?: string[] };
  /** Komşuluk: konu, cevap (konunun komşusu) ve dört şık. */
  neighbors: { subject: string; answer: string; options: string[] };
};

export const DEMO_PLACES: Record<DemoMap, DemoPlaces> = {
  // Ankara; Konya (Aksaray ve Karaman'la); Kayseri'nin komşusu Sivas.
  turkey: { tap: "6", choose: { answer: "42", options: ["68", "42", "70", "51"], focus: ["42", "68", "70"] }, neighbors: { subject: "38", answer: "58", options: ["42", "58", "44", "6"] } },
  // Kaliforniya; Colorado; Teksas'ın komşusu Oklahoma.
  us: { tap: "ca", choose: { answer: "co", options: ["ks", "co", "ut", "ne"] }, neighbors: { subject: "tx", answer: "ok", options: ["ks", "ok", "co", "ia"] } },
  // Gironde; Indre; Rhône'un komşusu Isère.
  fr: { tap: "33", choose: { answer: "36", options: ["18", "36", "23", "03"] }, neighbors: { subject: "69", answer: "38", options: ["38", "07", "73", "26"] } },
  // Bavyera; Hessen; Thüringen'in komşusu Saksonya.
  de: { tap: "by", choose: { answer: "he", options: ["be", "he", "by", "sn"] }, neighbors: { subject: "th", answer: "sn", options: ["be", "sn", "hh", "sl"] } },
  // Roma; Floransa; Milano'nun komşusu Bergamo.
  it: { tap: "rm", choose: { answer: "fi", options: ["si", "fi", "bo", "ar"] }, neighbors: { subject: "mi", answer: "bg", options: ["to", "bg", "ge", "vr"] } },
  // Madrid; Toledo; Cuenca'nın komşusu Valensiya.
  es: { tap: "m", choose: { answer: "to", options: ["av", "to", "cu", "ba"] }, neighbors: { subject: "cu", answer: "v", options: ["sg", "v", "j", "ba"] } },
  // Jalisco; Zacatecas; México eyaletinin komşusu Puebla.
  mx: { tap: "jal", choose: { answer: "zac", options: ["dur", "zac", "nay", "jal"] }, neighbors: { subject: "mex", answer: "pue", options: ["ver", "pue", "oax", "gua"] } },
  // Kyoto (Tokyo'nun sınırı güneydeki adaları da kapsıyor, harita çok uzaklaşırdı); Nagano; Osaka'nın komşusu Hyōgo.
  jp: { tap: "26", choose: { answer: "20", options: ["16", "20", "21", "15"] }, neighbors: { subject: "27", answer: "28", options: ["24", "28", "33", "25"] } },
  // São Paulo; Bahia; Goiás'ın komşusu Bahia.
  br: { tap: "sp", choose: { answer: "ba", options: ["pi", "ba", "go", "ma"] }, neighbors: { subject: "go", answer: "ba", options: ["pa", "ba", "sp", "pr"] } },
};

/**
 * Şıktaki ad. Japoncada bölüm eki (州, 県) atılır: soru zaten "これはどの州？" der ve ekli ad dar şıkka sığmaz. Japonya'nın
 * 都・道・府'u kalır (北海道 → 北海 olmasın).
 */
export function demoOptionName(name: string): string {
  return name.replace(/(?<=..)[州県]$/, "");
}

/** Tamamlama sahnesinde boş kalan ikinci parça: yerin en kısa adlı komşusu (şık dar telefona sığsın). */
function completeOther(map: DemoMap, place: string): string {
  return [...neighborIds(map, place)].sort((a, b) => locationName(map, a).length - locationName(map, b).length || a.localeCompare(b))[0];
}

/** Ülkenin dört sahnesi; adımlar her ülkede aynıdır. */
export function demoScenes(map: DemoMap): Record<AnswerStyle, DemoScene> {
  const { tap, choose, neighbors } = DEMO_PLACES[map];
  // Tamamlamanın yeri şıklı sahnenin yeridir: adı şıkka sığacak kadar kısa seçildi.
  const piece = choose.answer;
  const around = neighborIds(map, piece);
  const other = completeOther(map, piece);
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
