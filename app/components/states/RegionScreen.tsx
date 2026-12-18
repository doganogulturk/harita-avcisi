"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { DarkSystemBars } from "../NativeSystemBars";
import { MapPuzzle } from "../map-puzzle/MapPuzzle";
import { currentLocale, messages } from "@/lib/i18n";
import { isPackId, packPlaceName, packPlaces, PACKS, type PackId } from "@/lib/packs";
import { PUZZLE_BACK_HREF } from "@/lib/puzzle-rows";

/** /bolgeler?ulke=fr: sorgudaki ülke; bilinmeyen ya da eksikse ABD. */
export function RegionScreenFromQuery() {
  const ulke = useSearchParams().get("ulke");
  return <RegionScreen pack={isPackId(ulke) ? ulke : "us"} />;
}

/**
 * Bir ülke paketinin bütün bölümleriyle "Haritayı tamamla" (docs/ULKELER.md). İller'den farklı olarak bölge seçimi yok;
 * harita doğrudan açılır, geri tuşu Oyna ekranına döner. Tur kaydedilmez.
 */
export function RegionScreen({ pack }: { pack: PackId }) {
  const router = useRouter();
  const text = messages().packs[pack];
  const locale = currentLocale();
  // Haritadaki bölümün kimliği <path id="ca">; ad arayüz dilinde (Türkçede "Kaliforniya").
  const pieces = useMemo(
    () => packPlaces(pack).map((place) => ({ id: place.id, name: packPlaceName(pack, place.id, locale) })).sort((a, b) => a.name.localeCompare(b.name, locale)),
    [pack, locale],
  );
  return (
    <main className="safe-area sea-backdrop flex h-[100dvh] flex-col text-white">
      <DarkSystemBars />
      <MapPuzzle key={pack} mapUrl={PACKS[pack].mapUrl} olcum={{ tur: "bolgeler", kume: pack }} onBack={() => router.push(PUZZLE_BACK_HREF)} pieces={pieces} text={text.puzzle} title={text.country} />
    </main>
  );
}
