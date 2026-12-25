import { type Locale } from "@/lib/i18n";

/**
 * Profil'deki "Diğer uygulamalarım" (app/components/profile/OtherApps.tsx): aynı geliştiricinin App Store'daki öbür
 * uygulamaları, bu oyunu sevene en yakın olandan başlayarak. Sence yalnızca Türkçe olduğu için öbür dillerde görünmez.
 * Kısa tanıtımları sözlüktedir (otherApps); simgeler public/apps, Apple'ın resmî rozetleri public/badges klasöründe.
 */
export const OTHER_APPS = [
  { id: "sence", storeId: "6837025906", locales: ["tr"] },
  { id: "siralama", storeId: "6832872445" },
  { id: "mangala", storeId: "6841871077" },
  { id: "ringful", storeId: "6846045236" },
] as const satisfies readonly { id: string; storeId: string; locales?: readonly Locale[] }[];

export type OtherApp = (typeof OTHER_APPS)[number];
export type OtherAppId = OtherApp["id"];

export function otherApps(locale: Locale): OtherApp[] {
  return OTHER_APPS.filter((app) => !("locales" in app) || (app.locales as readonly Locale[]).includes(locale));
}

/** App Store adresi; Apple ziyaretçiyi kendi ülkesinin mağazasına götürür. */
export const appStoreUrl = (app: OtherApp) => `https://apps.apple.com/app/id${app.storeId}`;

/**
 * Apple'ın "App Store'dan indirin" rozeti (developer.apple.com/app-store/marketing/guidelines): bir düzende tek rozet,
 * en az 40 piksel yükseklik, çizimi değiştirilmez ve canlandırılmaz. Genişliği dile göre değişir.
 */
export const APP_STORE_BADGE_HEIGHT = 40;
export const APP_STORE_BADGE_WIDTH: Record<Locale, number> = { tr: 151, en: 120, de: 120, fr: 127, it: 120, es: 120, pt: 120, ja: 109 };
export const appStoreBadge = (locale: Locale) => `/badges/app-store-${locale}.svg`;
