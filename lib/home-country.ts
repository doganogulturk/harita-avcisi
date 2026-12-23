"use client";

import { useSyncExternalStore } from "react";
import { isPackId, type PackId } from "@/lib/packs";

/**
 * Ev ülkesi (docs/ULKELER.md): Oyna ve Antrenman'da Dünya'nın yanındaki ülke bölümü, oyun içi "başka tur" menüsü ve
 * ileride ana ekranın karoları bu ülkeyle açılır. Herkes her ülkeyi oynayabilir; ev ülkesi yalnızca neyin önde durduğunu
 * belirler. Dil ve ülke bağımsızdır (İngilizce oynayan biri Türkiye'yi, Türkçe oynayan biri ABD'yi seçebilir).
 *
 * "none": paketi olmayan bir bölgeden gelen oyuncu. Dünya öne çıkar, ülke bölümü "Bir ülke seç" der ve ABD'yi önerir.
 */
export type HomeCountry = "turkey" | PackId | "none";

const KEY = "harita-avcisi:home-country";
/** Eski sürümlerin hatırladığı harita; kaydı olan oyuncu Türkiye'yle başlamış demektir. Artık hiçbir ekran buraya yazmaz. */
const LEGACY_MAP_KEY = "harita-avcisi:intro-map";

export function isHomeCountry(value: unknown): value is HomeCountry {
  return value === "turkey" || value === "none" || isPackId(value);
}

/** Bölge kodundan (BCP 47'nin ikinci parçası, "en-US" → "US") ev ülkesi. */
const BY_REGION: Record<string, HomeCountry> = { TR: "turkey", US: "us", FR: "fr", DE: "de", IT: "it", ES: "es", MX: "mx", JP: "jp", BR: "br" };
/** Bölgesiz dil etiketi ("ja") yalnızca tek bir ülkede konuşulan dillerde ülke söyler; İspanyolca ve Portekizce söylemez. */
const BY_LANGUAGE: Record<string, HomeCountry> = { tr: "turkey", ja: "jp", fr: "fr", de: "de", it: "it" };

/**
 * İlk açılışta ev ülkesi: önce cihazın dil listesindeki ilk bölge ("en-US" → ABD, "de-TR" → Türkiye), bölge yoksa ilk dil
 * ("tr" → Türkiye, "ja" → Japonya). Bu sürümden önce oynamış oyuncu (eski harita kaydı var) Türkiye'de kalır: cihazı İngilizce diye
 * alıştığı ekran değişmesin.
 */
export function detectHomeCountry(languages: readonly string[], hasLegacyRecord: boolean): HomeCountry {
  if (hasLegacyRecord) return "turkey";
  for (const tag of languages) {
    const region = tag.split(/[-_]/)[1]?.toUpperCase();
    if (region && region.length === 2) return BY_REGION[region] ?? "none";
  }
  const language = languages[0]?.split(/[-_]/)[0]?.toLowerCase();
  return (language && BY_LANGUAGE[language]) || "none";
}

const listeners = new Set<() => void>();
let inMemory: HomeCountry | null = null;

function read(): HomeCountry {
  try {
    const stored = localStorage.getItem(KEY);
    if (isHomeCountry(stored)) return stored;
    if (inMemory) return inMemory;
    const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
    inMemory = detectHomeCountry(languages, localStorage.getItem(LEGACY_MAP_KEY) !== null);
    return inMemory;
  } catch {
    return inMemory ?? "turkey";
  }
}

export function setHomeCountry(value: HomeCountry) {
  inMemory = value;
  try {
    localStorage.setItem(KEY, value);
  } catch {
    // Depolama kapalı; seçim bu sayfa yaşamı boyunca bellekte kalır.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Sunucuda (statik dışa aktarım) Türkiye çizilir; tarayıcıda kayıtlı ya da algılanan ülkeye geçer. */
export function useHomeCountry(): HomeCountry {
  return useSyncExternalStore(subscribe, read, () => "turkey");
}
