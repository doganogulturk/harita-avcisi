"use client";

import { useSyncExternalStore } from "react";
import { BOARDS, GAME_MODES, type GameMode, type PlayKind, type TurkeyPrompt, type WorldPrompt } from "@/lib/game";
import { type WorldScope } from "@/lib/world-countries";

/**
 * Giriş ekranındaki seçimler tarayıcıda hatırlanır; antrenmandan ana menüye dönen oyuncu
 * yine Antrenman'ı ve bıraktığı kapsamı görür. Sunucuda her zaman varsayılan çizildiği için
 * hidrasyon uyuşmazlığı olmaz. Depolama kullanılamıyorsa seçim yalnızca sayfa açık kaldığı
 * sürece bellekte tutulur.
 */
function createPreference<T extends string>(key: string, isValid: (value: string) => value is T, fallback: T) {
  const listeners = new Set<() => void>();
  let inMemory: T = fallback;

  const read = (): T => {
    try {
      const stored = localStorage.getItem(key);
      if (stored !== null && isValid(stored)) return stored;
    } catch {
      // Depolama kapalı; bellekteki değer kullanılır.
    }
    return inMemory;
  };

  const write = (value: T) => {
    inMemory = value;
    try {
      localStorage.setItem(key, value);
    } catch {
      // Depolama kapalı; seçim bu sayfa yaşamı boyunca bellekte kalır.
    }
    listeners.forEach((listener) => listener());
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  return [() => useSyncExternalStore(subscribe, read, () => fallback), write] as const;
}

/**
 * Giriş ekranının oyunları: Oyna ("ranked"), Antrenman, Düello ve Oda. "friends" ikisinin ortak kapısıdır: Düello ya da
 * Oda kurulur, ya da kodla katılınır. Oyna ve Antrenman aynı ayar ekranıdır (usePlayKind seçer); "practice" adımı eski
 * geçmiş kayıtlarında kalmış olabilir ve aynı ekranı açar.
 */
export type IntroGame = "ranked" | "practice" | "friends" | "duel" | "room";
export type IntroGroup = "solo" | "friends";

const WORLD_PROMPTS: WorldPrompt[] = ["name", "flag", "capital"];
const TURKEY_PROMPTS: TurkeyPrompt[] = ["name", "plate"];
// Eski sürümlerin kaydettiği "normal" ve "hard" geçersiz sayılır ve "all"a düşer; kıta seçimleri korunur.
const SCOPES: WorldScope[] = ["all", "africa", "america", "asia", "europe"];

/**
 * Oyna ekranının "Nasıl oynamak istersin?" seçimi: haritaya dokunarak ("tap"), haritada işaretli yeri dört şıktan bularak
 * ("choose"), işaretli yerin komşusunu şıklardan bularak ("neighbors") ya da haritayı tamamlayarak ("complete": bütün
 * parçaları yerine yerleştirme; ayrı sayfalarda oynanır, süresizdir). Seçim hatırlanır; sonuç ekranındaki "tekrar oyna"
 * da aynı biçimle başlar.
 */
export type AnswerStyle = "tap" | "choose" | "neighbors" | "complete";
/** Soru soran biçimler: turu page.tsx oynatır. "complete" bunların dışındadır. */
export type QuizStyle = Exclude<AnswerStyle, "complete">;
export const [useAnswerStyle, setAnswerStyle] = createPreference<AnswerStyle>(
  "harita-avcisi:answer-style",
  (value): value is AnswerStyle => value === "tap" || value === "choose" || value === "neighbors" || value === "complete",
  "tap",
);

/**
 * Oyna ekranının sağ üstündeki Antrenman anahtarı: açıkken ("practice") tur süresiz, sınırsız ve kaydedilmez, Dünya'da
 * kıta seçilir. Son seçim hatırlanır; antrenman yapan oyuncu her seferinde yeniden açmaz.
 */
export const [usePlayKind, setPlayKind] = createPreference<PlayKind>(
  "harita-avcisi:play-kind",
  (value): value is PlayKind => value === "ranked" || value === "practice",
  "ranked",
);

/**
 * Düello ve odada son seçilen harita, ikisinde ortak; "" ise henüz seçilmedi (lib/versus-map.ts ev ülkesiyle açar).
 * 2.0 ve öncesinin "harita-avcisi:intro-map" anahtarı yeniden kullanılmaz: lib/home-country.ts o kaydı görünce oyuncuyu
 * eski sayıp ev ülkesini Türkiye yapar.
 */
export const [useStoredVersusMap, setVersusMap] = createPreference<GameMode | "">(
  "harita-avcisi:versus-map",
  (value): value is GameMode => (GAME_MODES as string[]).includes(value),
  "",
);

export const [useWorldScope, setWorldScope] = createPreference<WorldScope>(
  "harita-avcisi:intro-scope",
  (value): value is WorldScope => (SCOPES as string[]).includes(value),
  "all",
);

export const [useQuestionPrompt, setQuestionPrompt] = createPreference<WorldPrompt>(
  "harita-avcisi:intro-prompt",
  (value): value is WorldPrompt => (WORLD_PROMPTS as string[]).includes(value),
  "name",
);

/** Türkiye haritasının soru tipi ayrı saklanır; dünyada seçilen bayrak Türkiye'ye taşınmasın. */
export const [useTurkeyPrompt, setTurkeyPrompt] = createPreference<TurkeyPrompt>(
  "harita-avcisi:intro-turkey-prompt",
  (value): value is TurkeyPrompt => (TURKEY_PROMPTS as string[]).includes(value),
  "name",
);

/** Son kurulan düellonun ayarları ("turkey|normal|snatch"); düello kurulumu bunlarla açılır. */
export type DuelSettingsKey = `${GameMode}|${string}|${"snatch" | "shared"}`;
// "world|normal": kaldırılan mod; eski kaydın kuralı kaybolmasın (mod lib/duel.ts variantFor'da güncellenir).
const DUEL_SETTINGS: string[] = [...BOARDS.map((board) => `${board.mode}|${board.variant}`), "world|normal"].flatMap((mode) => [`${mode}|snatch`, `${mode}|shared`]);

export const [useDuelSettingsKey, setDuelSettingsKey] = createPreference<DuelSettingsKey>(
  "harita-avcisi:duel-settings",
  (value): value is DuelSettingsKey => DUEL_SETTINGS.includes(value),
  "turkey|normal|snatch",
);

/**
 * Bir kez gösterilen ekranların (tanıtım, dikeyde ilk oyunun ipuçları) görülüp görülmediği. Diğer seçimlerden farkı:
 * sunucuda ve depolama kapalıyken "görüldü" sayılır. Böylece sunucu bunları çizmez (geri dönen oyuncuda bir an belirip
 * kaybolmaz) ve depolaması kapalı tarayıcıda her açılışta tekrar gösterilmez.
 */
function createSeenFlag(key: string) {
  const listeners = new Set<() => void>();
  let isSeenInMemory = false;

  const read = (): boolean => {
    if (isSeenInMemory) return true;
    try {
      return localStorage.getItem(key) === "1";
    } catch {
      return true;
    }
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const useSeen = () => useSyncExternalStore(subscribe, read, () => true);

  const setSeen = () => {
    isSeenInMemory = true;
    try {
      localStorage.setItem(key, "1");
    } catch {
      // Depolama kapalı; bu sayfa yaşamı boyunca yine de bir daha gösterilmez.
    }
    listeners.forEach((listener) => listener());
  };

  return [useSeen, setSeen, read] as const;
}

export const [useGuideSeen, setGuideSeen] = createSeenFlag("harita-avcisi:guide-seen");

/** Dikey telefonda ilk oyundan önce bir kez gösterilen ipuçları: yan çevir, iki parmakla yakınlaştır (PlayTips). */
export const [usePlayTipsSeen, setPlayTipsSeen, readPlayTipsSeen] = createSeenFlag("harita-avcisi:play-tips-seen");

/**
 * Soru biçimi kartlarındaki "YENİ" rozeti: oyuncu o biçimi bir kez seçene kadar görünür. Yalnızca cihazda bir bayraktır;
 * sunucuya ya da analitiğe hiçbir şey gitmez. Sunucuda ve depolama kapalıyken "görüldü" sayılır (rozet çizilmez).
 */
export const [useChooseStyleSeen, setChooseStyleSeen] = createSeenFlag("harita-avcisi:style-choose-seen");
export const [useNeighborsStyleSeen, setNeighborsStyleSeen] = createSeenFlag("harita-avcisi:style-neighbors-seen");
