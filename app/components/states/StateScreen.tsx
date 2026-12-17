"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { DarkSystemBars } from "../NativeSystemBars";
import { MapPuzzle } from "../map-puzzle/MapPuzzle";
import { currentLocale, messages } from "@/lib/i18n";
import { packPlaceName, packPlaces, PACKS } from "@/lib/packs";

/**
 * /eyaletler: ABD'nin 50 eyaletiyle "Haritayı tamamla" (docs/ULKELER.md). İller'den farklı olarak bölge seçimi yok; harita
 * doğrudan açılır, geri tuşu ana ekrana döner. Washington DC haritada soluk görünür, yerleştirilmez. Tur kaydedilmez.
 */
export function StateScreen() {
  const router = useRouter();
  const { states } = messages();
  const locale = currentLocale();
  // Haritadaki eyaletin kimliği <path id="ca">; ad arayüz dilinde (Türkçede "Kaliforniya").
  const pieces = useMemo(
    () => packPlaces("us").map((place) => ({ id: place.id, name: packPlaceName("us", place.id, locale) })).sort((a, b) => a.name.localeCompare(b.name, locale)),
    [locale],
  );
  const text = useMemo(() => ({ ...states, count: states.stateCount }), [states]);
  return (
    <main className="safe-area sea-backdrop flex h-[100dvh] flex-col text-white">
      <DarkSystemBars />
      <MapPuzzle mapUrl={PACKS.us.mapUrl} olcum={{ tur: "eyaletler", kume: "us" }} onBack={() => router.push("/")} pieces={pieces} text={text} title={messages().setup.maps.us} />
    </main>
  );
}
