"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { flagUrl } from "@/lib/game";
import { type HomeCountry } from "@/lib/home-country";
import { messages } from "@/lib/i18n";
import { PACK_IDS, PACKS } from "@/lib/packs";
import { type Country } from "@/lib/versus-map";

/** Seçilebilen ülkeler: Türkiye ve paketler, her biri bayrağıyla. */
export const COUNTRY_OPTIONS: { id: Country; flag: string }[] = [{ id: "turkey", flag: "tr" }, ...PACK_IDS.map((pack) => ({ id: pack, flag: PACKS[pack].flag }))];

/**
 * Ülke bölümünün başlığı, aynı zamanda ülke seçici: "🇺🇸 ABD ▾". Dokununca ülkeler açılır. Oyna ve Antrenman'da seçilen
 * ülke ev ülkesi olur ve hatırlanır; düello, oda ve rövanşta yalnızca o oyunun haritasıdır (lib/versus-map.ts). Ülke
 * bilinmiyorsa (`home` "none") başlık "Bir ülke seç" der, altında önerilen ülkenin modları durur. `tone` "light": düello ve
 * odanın beyaz kartı, küçük başlık.
 */
export function CountryPicker({ home, shown, onPick, tone = "dark" }: { home: HomeCountry; shown: Country; onPick: (country: Country) => void; tone?: "dark" | "light" }) {
  const { setup } = messages();
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const flag = COUNTRY_OPTIONS.find((option) => option.id === shown)?.flag ?? "tr";
  const isLight = tone === "light";

  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  return (
    <div className="relative flex items-center gap-2" ref={ref}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label={setup.changeCountry}
        className={`hit-area -ml-1 flex min-w-0 items-center rounded-lg px-1 font-display font-bold transition focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none ${
          isLight ? "gap-1.5 text-base text-slate-900 hover:bg-slate-100 short:text-sm lg:text-lg" : "gap-2 text-lg text-inherit hover:bg-white/10 short:text-base lg:text-2xl"
        }`}
        onClick={() => setIsOpen((open) => !open)}
        type="button"
      >
        {home === "none" ? (
          <span className="truncate">{setup.pickCountry}</span>
        ) : (
          <>
            <Image alt="" className={`w-auto rounded-[2px] ${isLight ? "h-3.5 ring-1 ring-slate-200 lg:h-4" : "h-4 lg:h-5"}`} height={20} src={flagUrl(flag)} unoptimized width={30} />
            <span className="truncate">{setup.maps[shown]}</span>
          </>
        )}
        <svg aria-hidden="true" className={`h-4 w-4 shrink-0 transition-transform lg:h-5 lg:w-5 ${isOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <span aria-hidden="true" className={`h-px flex-1 ${isLight ? "bg-slate-200" : "bg-white/15"}`} />

      {isOpen && (
        <div className="absolute top-full left-0 z-20 mt-1.5 max-h-[min(24rem,50dvh)] w-56 overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/20" role="menu">
          {COUNTRY_OPTIONS.map((option) => {
            const isCurrent = home !== "none" && option.id === shown;
            return (
              <button
                aria-checked={isCurrent}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-bold transition focus-visible:outline-none ${
                  isCurrent ? "bg-cyan-50 text-cyan-800" : "text-slate-700 hover:bg-slate-100 focus-visible:bg-slate-100"
                }`}
                key={option.id}
                onClick={() => {
                  setIsOpen(false);
                  onPick(option.id);
                }}
                role="menuitemradio"
                type="button"
              >
                <Image alt="" className="h-4 w-auto rounded-[2px] ring-1 ring-slate-200" height={20} src={flagUrl(option.flag)} unoptimized width={30} />
                <span className="flex-1 truncate">{setup.maps[option.id]}</span>
                {isCurrent && (
                  <svg aria-hidden="true" className="h-4 w-4 text-cyan-600" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                    <path d="m5 12 5 5 9-11" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
