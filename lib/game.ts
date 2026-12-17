import { provinces, type Province } from "@/lib/turkish-plates";
import { currentLocale, messages } from "@/lib/i18n";
import { isPackId, packPlaceName, PACK_IDS, PACKS, type PackId, type PackPlace } from "@/lib/packs";
import { continentInfo, countryName, isContinentScope, type Continent, type Country, type WorldDifficulty, type WorldScope } from "@/lib/world-countries";

export type AnswerState = "correct" | "incorrect" | null;
/** Oyun modu: Türkiye, Dünya ya da bir ülke paketi (lib/packs, docs/ULKELER.md). */
export type GameMode = "turkey" | "world" | PackId;
export type GamePhase = "ready" | "playing" | "finished";
export type Question = Province | Country | PackPlace;
export type Player = { id: string; name: string; avatarUrl: string | null };
export type LeaderboardEntry = {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  score: number;
  duration_ms: number;
  best_streak: number;
};

/**
 * "ranked": 10 soruluk, 120 saniyelik Oyna turu (eski adıyla yarış; kimlik eski kayıtlarla uyumlu kalsın diye aynı).
 * Giriş gerekmez; giriş yapmış oyuncunun turu sunucuda açılıp kaydedilir (profil, rozetler, en çok yanlış yapılanlar),
 * girişsizin hiçbir şey kaydedilmez. Genel sıralama yoktur; yalnızca günün meydan okumasının sıralaması vardır.
 * "practice": girişsiz, süresiz, oyuncu bitirene kadar süren ve kaydedilmeyen antrenman.
 */
export type PlayKind = "ranked" | "practice";

/**
 * Soruda ne gösterilir: yerin adı, ülkenin bayrağı ya da başkenti, ilin plakası, paket bölümünün kodu (ABD'de "CA").
 * Bayrak yalnızca dünya haritasında, plaka yalnızca Türkiye haritasında, kod yalnızca ülke paketlerinde kullanılır.
 * Başkent dünyada ülkenin başkenti, ülke paketinde bölümün merkezidir (ABD'de eyalet başkenti).
 */
export type QuestionPrompt = "name" | "flag" | "capital" | "plate" | "code";
export type WorldPrompt = Extract<QuestionPrompt, "name" | "flag" | "capital">;
export type TurkeyPrompt = Extract<QuestionPrompt, "name" | "plate">;
export type PackPrompt = Extract<QuestionPrompt, "name" | "code" | "capital">;

/**
 * Oyuncunun giriş ekranında seçtiği tur. Giriş gerekiyorsa giriş bitene kadar saklanır.
 * `continent` yalnızca dünya antrenmanında kullanılır; o kıtanın tüm ülkeleri sorulur.
 * `prompt` verilmezse soru ülke/il adıyla sorulur. `daily`: günün meydan okuması (lib/daily.ts); sıralamalı bir turdur,
 * soruları gün boyu herkes için aynıdır. `focusIds`: yalnızca antrenmanda; doluysa havuz bu yerlerle (oyuncunun zayıf
 * yerleri) sınırlanır ve tur o yerlerle kurulur (app/page.tsx poolFor). `choices`: şıklı soru biçimi; haritada soru yerine
 * işaretli bir yer gösterilir ve dört şıktan biri seçilir (lib/choices.ts). Cevap yine bir yer kimliğidir, sunucu aynı
 * doğrulamayı yapar; günlük meydan okuma, düello ve odada kullanılmaz. `neighbors`: komşuluk sorusu (beş modda, Oyna'da ve
 * antrenmanda): harita bir yeri işaretler, "X ile komşu olan hangisi?" diye sorulur ve modun gösterimiyle (ad, plaka, bayrak,
 * başkent) dört şık çıkar (lib/neighbors.ts). Soru havuzundaki yer cevaptır, işaretlenen yer konudur. Hiçbir zaman kaydedilmez.
 */
export type PlayChoice = {
  kind: PlayKind;
  mode: GameMode;
  difficulty: WorldDifficulty;
  continent?: Continent;
  prompt?: QuestionPrompt;
  daily?: boolean;
  focusIds?: readonly string[];
  choices?: boolean;
  neighbors?: boolean;
};

/**
 * Bu tur sunucuda açılıp kaydedilir mi? Oyna (giriş yapmış oyuncuda) ve günlük meydan okuma kaydedilir; antrenman ve komşuluk turu
 * kaydedilmez. Komşuluk turunda sunucu yalnızca cevap olan ili görür, sorunun konusunu bilmez; kayıt "Kayseri bilindi" gibi okunur ve
 * 81 il rozetini ile zayıf yer listesini bozar. Giriş yapmamış oyuncunun turu bu karardan bağımsız olarak hiç kaydedilmez.
 */
export function isSavedChoice(choice: PlayChoice): boolean {
  return choice.kind === "ranked" && !choice.neighbors;
}

export function isFlagChoice(choice: PlayChoice): boolean {
  return choice.mode === "world" && choice.prompt === "flag";
}

export function isPlateChoice(choice: PlayChoice): boolean {
  return choice.mode === "turkey" && choice.prompt === "plate";
}

/** Başkent turu: dünyada ülkelerin başkentleri, ülke paketinde bölümlerin merkezleri. */
export function isCapitalChoice(choice: PlayChoice): boolean {
  return choice.mode !== "turkey" && choice.prompt === "capital";
}

/** Ülke paketinin kodlar turu (ABD'de eyalet kısaltmaları). */
export function isCodeChoice(choice: PlayChoice): boolean {
  return isPackId(choice.mode) && choice.prompt === "code";
}

/** Haritanın görünen adı: Türkiye, Dünya ya da paketin ülkesi. */
function mapLabel(mode: GameMode): string {
  return messages().setup.maps[mode];
}

/** Soru tipinin adı (Bayrak, Başkent, Plaka); yer adıyla sorulan turda yok. */
function promptLabel(choice: PlayChoice): string | undefined {
  const boards = messages().boards;
  if (isFlagChoice(choice)) return boards.flags;
  if (isCapitalChoice(choice)) return boards.capitals;
  if (isPlateChoice(choice)) return boards.plates;
  if (isPackId(choice.mode) && isCodeChoice(choice)) return messages().packs[choice.mode].code;
}

/** Şıklı soru biçimindeki turun etiketi, olağan etiketin sonuna "· Şıklı" ekler (sonuç ekranı, paylaşım). */
export function choiceLabel(choice: PlayChoice): string {
  const label = baseChoiceLabel(choice);
  if (choice.neighbors) return `${label} · ${messages().choice.neighbors}`;
  return choice.choices ? `${label} · ${messages().choice.choices}` : label;
}

function baseChoiceLabel(choice: PlayChoice): string {
  const { kind, mode, difficulty, continent } = choice;
  const { boards, choice: text } = messages();
  const prompt = promptLabel(choice);
  if (choice.daily) return text.daily(prompt ?? (mode === "turkey" ? boards.turkey : boards.world));
  if (isPackId(mode)) {
    const map = mapLabel(mode);
    const label = prompt ? `${map} · ${prompt}` : map;
    if (kind === "practice" && choice.focusIds) return text.practice(`${label} · ${text.weak}`);
    return kind === "practice" ? text.practice(label) : label;
  }
  if (kind === "ranked" && prompt) return prompt;
  const map = mode === "turkey" ? boards.turkey : continent ? continentInfo(continent).label : difficulty === "hard" ? boards.world : boards.legacyWorld;
  const label = prompt ? `${map} · ${prompt}` : map;
  // Zayıf yerlerle antrenman ("Bunları çalış"): kıta yerine "Zayıf yerlerin" yazar.
  if (kind === "practice" && choice.focusIds) return text.practice(`${prompt ? `${mode === "turkey" ? boards.turkey : boards.world} · ${prompt}` : mode === "turkey" ? boards.turkey : boards.world} · ${text.weak}`);
  return kind === "practice" ? text.practice(label) : label;
}

export function flagUrl(countryCode: string): string {
  return `/flags/${countryCode}.svg`;
}

/** Plakalar tek haneli illerde de iki haneyle yazılır: 6 değil 06. */
export function formatPlate(plate: number): string {
  return String(plate).padStart(2, "0");
}

export const GAME_DURATION_MS = 120000;
export const GAME_DURATION_SECONDS = GAME_DURATION_MS / 1000;
export const QUESTION_TRANSITION_MS = 3000;
export const LEADERBOARD_LIMIT = 50;
export const QUESTIONS_PER_ROUND = 10;

export const MAP_URLS: Record<GameMode, string> = {
  turkey: "/maps/turkey.svg",
  world: "/maps/world.svg",
  ...(Object.fromEntries(PACK_IDS.map((pack) => [pack, PACKS[pack].mapUrl])) as Record<PackId, string>),
};

export const GAME_MODES: GameMode[] = ["turkey", "world", ...PACK_IDS];

/**
 * Her oynanış türünün kendi sıralaması var; bayrak ve plaka turları isimli turlarla yarışmaz. Dünyanın isimli
 * sıralaması veritabanında "hard" türüdür (179 ülke); kaldırılan "normal" türün eski skorları gösterilmez.
 */
export type BoardId = "turkey" | "turkey-plates" | "world-hard" | "world-flags" | "world-capitals" | PackId | `${PackId}-codes` | `${PackId}-capitals`;

/**
 * Veritabanındaki `variant` sütunu. Bayrak turları 179 ülkenin tamamından, başkent turları başkenti listede olan
 * ülkelerden (lib/world-capitals.ts), plaka turları 81 ilden sorulur.
 */
export type BoardVariant = WorldDifficulty | "flags" | "capitals" | "plates" | "codes";

/** Sıralamalar; adları arayüz dilindedir. */
export const BOARDS: { id: BoardId; readonly label: string; mode: GameMode; variant: BoardVariant }[] = [
  { id: "turkey", get label() { return messages().boards.turkey; }, mode: "turkey", variant: "normal" },
  { id: "turkey-plates", get label() { return messages().boards.plates; }, mode: "turkey", variant: "plates" },
  { id: "world-hard", get label() { return messages().boards.world; }, mode: "world", variant: "hard" },
  { id: "world-flags", get label() { return messages().boards.flags; }, mode: "world", variant: "flags" },
  { id: "world-capitals", get label() { return messages().boards.capitals; }, mode: "world", variant: "capitals" },
  ...PACK_IDS.flatMap((pack) => packBoards(pack)),
];

/** Paketin sıralamaları: bölümler, varsa kodlar ve merkezler. Etiketleri ülkenin adıyla ("ABD", "ABD · Kısaltma"). */
function packBoards(pack: PackId): { id: BoardId; readonly label: string; mode: GameMode; variant: BoardVariant }[] {
  const boards: { id: BoardId; readonly label: string; mode: GameMode; variant: BoardVariant }[] = [
    { id: pack, get label() { return messages().setup.maps[pack]; }, mode: pack, variant: "normal" },
  ];
  if (PACKS[pack].hasCodes) {
    boards.push({ id: `${pack}-codes`, get label() { return `${messages().setup.maps[pack]} · ${messages().packs[pack].code}`; }, mode: pack, variant: "codes" });
  }
  if (PACKS[pack].hasSeats) {
    boards.push({ id: `${pack}-capitals`, get label() { return `${messages().setup.maps[pack]} · ${messages().packs[pack].seat}`; }, mode: pack, variant: "capitals" });
  }
  return boards;
}

/** Yalnızca Türkiye ve Dünya sıralamaları: günün meydan okuması, düello ve oda ülke paketlerini henüz bilmez. */
export const CLASSIC_BOARDS = BOARDS.filter((board) => board.mode === "turkey" || board.mode === "world");

/** Her sıralamanın girişleri; günün meydan okumasının sıralamaları (lib/daily.ts) bu biçimi kullanır. */
export type Leaderboards = Record<BoardId, LeaderboardEntry[]>;

/** Her sıralama için boş liste; sıralamalar yüklenemediğinde ya da henüz yüklenmediğinde. */
export function emptyLeaderboards(): Record<BoardId, LeaderboardEntry[]> {
  return Object.fromEntries(CLASSIC_BOARDS.map((board) => [board.id, []])) as unknown as Record<BoardId, LeaderboardEntry[]>;
}

export const FLAG_CHOICE: PlayChoice = { kind: "ranked", mode: "world", difficulty: "hard", prompt: "flag" };
export const CAPITAL_CHOICE: PlayChoice = { kind: "ranked", mode: "world", difficulty: "hard", prompt: "capital" };
export const PLATE_CHOICE: PlayChoice = { kind: "ranked", mode: "turkey", difficulty: "normal", prompt: "plate" };

export function choiceForBoard(board: { mode: GameMode; variant: BoardVariant }): PlayChoice {
  if (isPackId(board.mode)) return packChoice("ranked", board.mode, board.variant === "codes" ? "code" : board.variant === "capitals" ? "capital" : "name");
  if (board.variant === "flags") return FLAG_CHOICE;
  if (board.variant === "capitals") return CAPITAL_CHOICE;
  if (board.variant === "plates") return PLATE_CHOICE;
  return { kind: "ranked", mode: board.mode, difficulty: board.variant === "codes" ? "normal" : board.variant };
}

/**
 * Giriş ekranındaki kapsam ve soru tipi seçimlerini bir tura çevirir. Yarış her zaman 179 ülkenin tamamından sorulur.
 * Kıta yalnızca antrenmanda seçilebilir; kendi sıralaması olmadığı için yarışta yok sayılır.
 */
export function worldChoice(kind: PlayKind, scope: WorldScope, prompt: WorldPrompt): PlayChoice {
  if (kind === "ranked") return prompt === "flag" ? FLAG_CHOICE : prompt === "capital" ? CAPITAL_CHOICE : { kind, mode: "world", difficulty: "hard" };
  if (isContinentScope(scope)) return { kind, mode: "world", difficulty: "hard", continent: scope, prompt };
  return { kind, mode: "world", difficulty: "hard", prompt };
}

/** Türkiye turları yalnızca 81 ilden sorulur; zorluk seçimi yoktur, soru tipi sıralamayı belirler. */
export function turkeyChoice(kind: PlayKind, prompt: TurkeyPrompt): PlayChoice {
  return prompt === "plate" ? { kind, mode: "turkey", difficulty: "normal", prompt } : { kind, mode: "turkey", difficulty: "normal" };
}

/** Ülke paketinin turu: bütün bölümlerden sorulur; soru tipi sıralamayı belirler. */
export function packChoice(kind: PlayKind, pack: PackId, prompt: PackPrompt): PlayChoice {
  return prompt === "name" ? { kind, mode: pack, difficulty: "normal" } : { kind, mode: pack, difficulty: "normal", prompt };
}

export function boardVariantFor(choice: PlayChoice): BoardVariant {
  if (isCodeChoice(choice)) return "codes";
  if (isPackId(choice.mode)) return isCapitalChoice(choice) ? "capitals" : "normal";
  if (isFlagChoice(choice)) return "flags";
  if (isCapitalChoice(choice)) return "capitals";
  if (isPlateChoice(choice)) return "plates";
  return choice.difficulty;
}

export function boardIdFor(choice: PlayChoice): BoardId {
  if (isPackId(choice.mode)) return isCodeChoice(choice) ? `${choice.mode}-codes` : isCapitalChoice(choice) ? `${choice.mode}-capitals` : choice.mode;
  if (choice.mode === "turkey") return isPlateChoice(choice) ? "turkey-plates" : "turkey";
  if (isFlagChoice(choice)) return "world-flags";
  if (isCapitalChoice(choice)) return "world-capitals";
  return "world-hard";
}

export const LOCATION_SELECTOR: Record<GameMode, string> = {
  turkey: "g[data-plakakodu]",
  world: "[data-country-code]",
  ...(Object.fromEntries(PACK_IDS.map((pack) => [pack, "[data-loc]"])) as Record<PackId, string>),
};

export function questionName(question: Question): string {
  if ("pack" in question) return packPlaceName(question.pack, question.id, currentLocale());
  return "city" in question ? question.city : countryName(question);
}

export function correctLocationId(question: Question): string {
  if ("pack" in question) return question.id;
  return "city" in question ? String(question.plate) : question.code;
}

export function locationIdOf(element: SVGElement | null | undefined, mode: GameMode): string | undefined {
  if (isPackId(mode)) return element?.dataset.loc;
  return mode === "turkey" ? element?.dataset.plakakodu : element?.dataset.countryCode;
}

export function isSameLocation(mode: GameMode, first: string | null | undefined, second: string | null | undefined): boolean {
  if (first == null || second == null) return false;
  return mode === "turkey" ? Number(first) === Number(second) : first === second;
}

/** Yarış turunda verilen bir cevap; sunucu puanı ve en uzun seriyi bu listeden hesaplar. */
export type AnswerRecord = { location: string; selected: string };

/** location_stats view'inin bir satırı: bir yerin o sıralamadaki yanlış cevap istatistiği. */
export type LocationStat = {
  location_id: string;
  asked: number;
  wrong: number;
  wrong_rate: number;
  most_confused_with: string;
  confused_count: number;
};

export const MOST_MISSED_LIMIT = 5;

/** my_weak_spots fonksiyonunun bir satırı: oyuncunun kendi cevaplarından, bir modda en çok yanlış yaptığı yer. */
export type WeakSpot = {
  location_id: string;
  asked: number;
  wrong: number;
  most_confused_with: string;
  last_at: string;
};

/** Sonuç ekranında ve profilde gösterilen zayıf yer sayısı; "Bunları çalış" antrenmanı en çok bu kadar yerle kurulur. */
export const WEAK_SPOTS_LIMIT = 10;
/** Antrenman en az bu kadar yerle kurulur; daha azında tur çok kısa olur ve aynı yerler hemen tekrar eder. */
export const WEAK_SPOTS_MIN_PRACTICE = 3;

/**
 * Türkiye haritasında plaka "06" diye yazılır, soruda ise 6'dır. Sunucuya ve istatistiğe her yer
 * tek biçimde gider: Türkiye'de başında sıfır olmayan plaka, dünyada ISO kodu.
 */
export function normalizeLocationId(mode: GameMode, locationId: string): string {
  return mode === "turkey" ? String(Number(locationId)) : locationId;
}

const PROVINCE_NAMES = new Map(provinces.map((province) => [String(province.plate), province.city]));
export function locationName(mode: GameMode, locationId: string): string {
  if (isPackId(mode)) return packPlaceName(mode, locationId, currentLocale());
  return mode === "turkey" ? (PROVINCE_NAMES.get(locationId) ?? locationId.toUpperCase()) : countryName(locationId);
}

export function formatTime(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function playerFromUser(user: { id: string; email?: string; user_metadata: Record<string, unknown> }): Player {
  const { full_name: fullName, name, avatar_url: avatar, picture, display_name: guestName } = user.user_metadata;
  const displayName = [fullName, name, guestName, user.email].find((value): value is string => typeof value === "string" && value.trim().length > 0) ?? "Oyuncu";
  const avatarUrl = [avatar, picture].find((value): value is string => typeof value === "string" && value.length > 0) ?? null;
  return { id: user.id, name: displayName.trim(), avatarUrl };
}
