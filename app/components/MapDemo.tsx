"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { CodeBadge, PlateBadge } from "./GameTopBar";
import { flagUrl, isSameLocation, LOCATION_SELECTOR, locationIdOf, locationName, type GameMode, type QuestionPrompt } from "@/lib/game";
import { useMapMarkup } from "@/lib/hooks/useMapMarkup";
import { currentLocale, messages } from "@/lib/i18n";
import { isPackId, packPlaceCode, packPlaceSeat, type PackId } from "@/lib/packs";
import { capitalOf } from "@/lib/world-capitals";
import { continentLocationIds, isContinentScope, type WorldScope } from "@/lib/world-countries";

/**
 * Haritada oyunun kendisini gösteren kısa döngü: soru çıkar, bir an sonra doğru yer yeşil yanar, sonraki soruya geçilir.
 * "Nasıl oynanır?" tanıtımı ve giriş ekranının ikinci adımındaki önizleme kullanır.
 */
export type DemoQuestion = { mode: GameMode; id: string; prompt: QuestionPrompt };

/** Her soru iki adımdır: önce soru, sonra cevap. */
export const DEMO_STEP_MS = 1000;

/**
 * Döngünün adımı. `resetKey` değişince (ör. soru tipi seçildi) döngü baştan, soruyla başlar; oyuncu seçiminin etkisini
 * hemen görür. Hareket azaltma açıksa döngü durur, ilk soru gösterilir.
 */
export function useDemoCycle(count: number, resetKey: string, stepMs = DEMO_STEP_MS) {
  const [state, setState] = useState({ key: resetKey, step: 0 });
  const step = state.key === resetKey ? state.step : 0;

  useEffect(() => {
    if (count === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      setState((current) => ({ key: resetKey, step: current.key === resetKey ? current.step + 1 : 1 }));
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [count, resetKey, stepMs]);

  return { index: count === 0 ? 0 : Math.floor(step / 2) % count, isRevealed: step % 2 === 1 };
}

/** Sorunun yazısı: "Ankara nerede?", plaka, bayrak, başkent ya da ülke paketinin kodu; cevapta "✓ Ankara". */
export function DemoPrompt({ question, isRevealed }: { question: DemoQuestion; isRevealed: boolean }) {
  const name = locationName(question.mode, question.id);
  const { demo } = messages();
  if (isRevealed) return <>✓ {name}</>;
  if (question.prompt === "plate") {
    return (
      <>
        <PlateBadge plate={Number(question.id)} size="sm" />
        {demo.whichProvince}
      </>
    );
  }
  if (question.prompt === "flag") {
    return (
      <>
        <Image alt="" className="h-[1.2em] w-auto rounded-[3px] border border-slate-200" height={24} src={flagUrl(question.id)} unoptimized width={32} />
        {demo.whichCountry}
      </>
    );
  }
  // Ülke paketinde yalnızca kod ya da merkez yazar, oyundaki gibi; ne sorulduğunu haritanın köşesindeki not söyler.
  if (isPackId(question.mode) && question.prompt === "code") return <CodeBadge code={packPlaceCode(question.mode, question.id)} size="sm" />;
  if (isPackId(question.mode) && question.prompt === "capital") {
    return (
      <>
        <span aria-hidden="true">🏛️</span>
        {packPlaceSeat(question.mode, question.id, currentLocale())}
      </>
    );
  }
  if (question.prompt === "capital") {
    return (
      <>
        <span aria-hidden="true">🏛️</span>
        {demo.capitalWhich(capitalOf(question.id) ?? "")}
      </>
    );
  }
  return <>{demo.where(name)}</>;
}

/** Sorunun durduğu yuvarlak etiket; cevapta yeşile döner. */
export function DemoPill({ question, isRevealed, className = "", style }: { question: DemoQuestion; isRevealed: boolean; className?: string; style?: React.CSSProperties }) {
  return (
    <div
      style={style}
      className={`pointer-events-none absolute left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-1.5 font-display font-bold whitespace-nowrap shadow-sm transition-colors ${
        isRevealed ? "bg-emerald-500 text-white" : "bg-cyan-50 text-cyan-800"
      } ${className}`}
    >
      <DemoPrompt isRevealed={isRevealed} question={question} />
    </div>
  );
}

/**
 * Önizlemede sorulanlar: küçük haritada da seçilen yerin yeşil yandığı görünsün diye büyük ve tanınır yerler. Kıtalar
 * birbirini izler; kıta seçilince yalnızca o kıtadakiler kalır.
 */
const WORLD_PREVIEW = [
  "br", "cn", "eg", "fr", "au", "us", "in", "za", "es", "ar", "ru", "ng", "it", "mx", "jp", "dz", "de", "ca",
  "sa", "ke", "gb", "co", "kz", "ma", "se", "pe", "tr", "et", "pl", "cl", "ir", "cd", "ua", "ve", "mn", "ao",
  "gr", "th", "ly", "no", "id", "tz", "fi", "pk", "sd",
];
const TURKEY_PREVIEW = ["6", "35", "25", "34", "42", "61", "7", "21", "16", "65", "1", "58"];
/** Ülke paketlerinde önizlemede sorulanlar (tests/versus.test.ts kimliklerin paketten olduğunu denetler). */
export const PACK_PREVIEW: Record<PackId, readonly string[]> = {
  us: ["ca", "tx", "fl", "ny", "co", "mt", "wa", "il", "az", "ga"],
  de: ["by", "ni", "nw", "bw", "bb", "he", "sn", "mv", "th", "rp"],
  fr: ["33", "29", "13", "59", "24", "67", "21", "63", "31", "51"],
  it: ["rm", "to", "pa", "fi", "ss", "bz", "fg", "cs", "pg", "bo"],
  es: ["m", "z", "ba", "se", "v", "b", "le", "to", "co", "gr"],
  mx: ["chh", "jal", "yuc", "son", "ver", "oax", "nle", "bcn", "chp", "dur"],
  br: ["am", "ba", "mg", "sp", "pa", "rs", "mt", "go", "pi", "ma"],
  jp: ["01", "20", "05", "46", "07", "34", "28", "15", "39", "22"],
};

/** Haritanın yükseklik / genişlik oranı (SVG viewBox); soru etiketi çizilen haritanın hemen üstüne oturur. */
function mapAspect(markup: string): number {
  const [, , width, height] = (/viewBox="([^"]+)"/.exec(markup)?.[1] ?? "").split(/[\s,]+/).map(Number);
  return width > 0 && height > 0 ? height / width : 0.6;
}
/** Etiketin haritanın üstünde kapladığı şerit. */
const PILL_BAND = "2.75rem";

function previewQuestions(mode: GameMode, scope: WorldScope, prompt: QuestionPrompt): DemoQuestion[] {
  if (mode === "turkey") return TURKEY_PREVIEW.map((id) => ({ mode, id, prompt }));
  if (isPackId(mode)) return PACK_PREVIEW[mode].map((id) => ({ mode, id, prompt }));
  const inScope = isContinentScope(scope) ? continentLocationIds(scope) : null;
  return WORLD_PREVIEW.filter((id) => (!inScope || inScope.has(id)) && (prompt !== "capital" || capitalOf(id))).map((id) => ({ mode, id, prompt }));
}

/**
 * Giriş ekranının ikinci adımındaki harita: seçilen harita, kapsam (kıta vurgulanır) ve soru tipiyle oyunun kendisi
 * döner. Seçim değişince döngü o seçimin sorusuyla baştan başlar. Tıklanamaz, ekran okuyucudan gizlidir. Dışarıdan verilen
 * `--note-band`, haritanın altında kutudaki not için boş bırakılacak şerittir.
 */
export function SetupPreviewMap({ mode, scope, prompt }: { mode: GameMode; scope: WorldScope; prompt: QuestionPrompt }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { mapMarkup } = useMapMarkup(mode);
  const questions = previewQuestions(mode, scope, prompt);
  const { index, isRevealed } = useDemoCycle(questions.length, `${mode}|${scope}|${prompt}`);
  const question = questions[index];

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const highlighted = mode === "world" && isContinentScope(scope) ? continentLocationIds(scope) : null;
    container.querySelectorAll<SVGElement>(LOCATION_SELECTOR[mode]).forEach((location) => {
      const id = locationIdOf(location, mode) ?? "";
      location.classList.toggle("scope-active", highlighted?.has(id) ?? false);
      location.classList.toggle("map-correct", isRevealed && question !== undefined && isSameLocation(mode, id, question.id));
    });
  }, [isRevealed, mapMarkup, mode, question, scope]);

  if (!mapMarkup) return null;

  // Harita genişliğe sığdığında kutunun ortasında durur ve üstünde boşluk kalır; etiket o boşluğun dibine, haritanın
  // hemen üstüne iner (kutu ölçüsü container birimleriyle okunur). Harita yüksekliğe sığıyorsa etiket kutunun en üstündedir.
  const pillTop = `calc(0.25rem + max(0px, (100cqh - ${PILL_BAND} - var(--note-band, 0px) - 100cqw * ${mapAspect(mapMarkup)}) / 2))`;

  return (
    <div aria-hidden="true" className="relative h-full w-full [container-type:size]">
      {question && <DemoPill className="text-sm short:right-0 short:left-auto short:translate-x-0 lg:text-lg" isRevealed={isRevealed} question={question} style={{ top: pillTop }} />}
      <div
        className="map-preview absolute inset-x-0 bottom-[var(--note-band,0px)]"
        dangerouslySetInnerHTML={{ __html: mapMarkup }}
        key={mode}
        ref={containerRef}
        style={{ top: PILL_BAND, height: "auto" }}
      />
    </div>
  );
}
