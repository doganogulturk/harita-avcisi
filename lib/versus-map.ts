"use client";

import { useState } from "react";
import { type GameMode } from "@/lib/game";
import { type HomeCountry, useHomeCountry } from "@/lib/home-country";
import { useStoredVersusMap } from "@/lib/intro-preferences";

/** Ülke seçicide duran ülke: Türkiye ya da bir ülke paketi. */
export type Country = Exclude<HomeCountry, "none">;

/** Ev ülkesi yokken ("none") ülke bölümünün önerdiği ülke. */
export const SUGGESTED_COUNTRY: Country = "us";

/**
 * Düello ve oda kurarken seçili harita. Son seçim hatırlanır ve ikisinde ortaktır; henüz seçim yoksa ekran oyuncunun ev
 * ülkesiyle, ev ülkesi yoksa Dünya'yla açılır. Buradaki seçim ev ülkesini değiştirmez: arkadaşlarıyla Brezilya oynayan
 * oyuncunun Oyna ekranı kendi ülkesinde kalır.
 */
export function useVersusMap(): GameMode {
  const stored = useStoredVersusMap();
  const home = useHomeCountry();
  return stored || (home === "none" ? "world" : home);
}

/**
 * Düello, oda ve rövanşta Dünya'nın yanındaki ülke bölümü: seçili harita bir ülkeyse o, Dünya seçiliyken en son bakılan
 * ülke, o da yoksa ev ülkesi. `known` "none" ise oyuncu henüz ülke seçmemiştir ve bölüm `shown` ülkesini önerir;
 * `isWorldFirst` ev ülkesi olmayan oyuncuda Dünya'yı öne alır (Oyna'daki gibi).
 */
export function useShownCountry(map: GameMode): { known: HomeCountry; shown: Country; isWorldFirst: boolean } {
  const home = useHomeCountry();
  const [last, setLast] = useState<Country | null>(null);
  if (map !== "world" && map !== last) setLast(map);
  const known = map !== "world" ? map : (last ?? home);
  return { known, shown: known === "none" ? SUGGESTED_COUNTRY : known, isWorldFirst: home === "none" };
}
