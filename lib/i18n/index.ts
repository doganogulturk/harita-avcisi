import { useSyncExternalStore } from "react";
import { de } from "./de";
import { en } from "./en";
import { es } from "./es";
import { fr } from "./fr";
import { it } from "./it";
import { ja } from "./ja";
import { pt } from "./pt";
import { tr, type Messages } from "./tr";

/**
 * Arayüz dili: sekiz dilden biri (docs/ULKELER.md). İlk açılışta cihazın / tarayıcının ilk dili (desteklenmiyorsa
 * İngilizce), profil ayarlarından değiştirilirse o seçim hatırlanır. Metinler dil başına bir sözlüktedir (tr.ts, en.ts,
 * de.ts…); hepsi Türkçeyle aynı yapıda olmak zorunda olduğu için eksik çeviri derlemede yakalanır.
 *
 * Dil değişince bütün sayfa o dilde yeniden kurulur (LocaleRoot); bu yüzden bileşenler ve saf fonksiyonlar (choiceLabel
 * gibi) metni doğrudan `messages()`tan okur, abonelik gerekmez. Sunucuda ve ilk istemci çiziminde Türkçe çizilir,
 * hidrasyon uyuşmazlığı olmaz.
 */
export const LOCALES = ["tr", "en", "de", "fr", "it", "es", "pt", "ja"] as const;
export type Locale = (typeof LOCALES)[number];
export type { Messages };

/**
 * Dil seçicide görünen ad (her dil kendi adıyla), bayrağı ve tarih / sayı biçimleri için etiketi. Portekizce Brezilya
 * Portekizcesidir.
 */
export const LOCALE_INFO: Record<Locale, { name: string; flag: string; tag: string }> = {
  tr: { name: "Türkçe", flag: "tr", tag: "tr-TR" },
  en: { name: "English", flag: "gb", tag: "en-GB" },
  de: { name: "Deutsch", flag: "de", tag: "de-DE" },
  fr: { name: "Français", flag: "fr", tag: "fr-FR" },
  it: { name: "Italiano", flag: "it", tag: "it-IT" },
  es: { name: "Español", flag: "es", tag: "es-ES" },
  pt: { name: "Português", flag: "br", tag: "pt-BR" },
  ja: { name: "日本語", flag: "jp", tag: "ja-JP" },
};

const STORAGE_KEY = "harita-avcisi:locale";
const DICTIONARIES: Record<Locale, Messages> = { tr, en, de, fr, it, es, pt, ja };

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** Cihaz dilinden arayüz dili: "de-AT" → Almanca, "pt-PT" → Portekizce; desteklenmeyen dil İngilizce. */
export function localeFromLanguage(language: string): Locale {
  const base = language.toLowerCase().split(/[-_]/)[0];
  return isLocale(base) ? base : "en";
}

/** Şu an çizilen dil; LocaleRoot her çizimde günceller. Testlerde ve sunucuda Türkçe. */
let current: Locale = "tr";
let chosen: Locale | null = null;
const listeners = new Set<() => void>();

function detectLocale(): Locale {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isLocale(stored)) return stored;
  } catch {
    // Depolama kapalı; cihaz diline bakılır.
  }
  return localeFromLanguage(navigator.languages?.[0] ?? navigator.language ?? "tr");
}

function readLocale(): Locale {
  chosen ??= detectLocale();
  return chosen;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribe, readLocale, () => "tr");
}

export function setLocale(locale: Locale) {
  chosen = locale;
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // Depolama kapalı; seçim bu sayfa yaşamı boyunca geçerli.
  }
  listeners.forEach((listener) => listener());
}

/** LocaleRoot çizerken çağırır; altındaki her şey bu dilde çizilir. */
export function applyLocale(locale: Locale) {
  current = locale;
}

export function currentLocale(): Locale {
  return current;
}

/** Şu anki dilin metinleri. */
export function messages(): Messages {
  return DICTIONARIES[current];
}

/** Tarih ve sayı biçimleri için dil etiketi. */
export function localeTag(): string {
  return LOCALE_INFO[current].tag;
}
