"use client";

import { useEffect, useRef, useState } from "react";
import { LOCATION_SELECTOR, locationIdOf, locationName, normalizeLocationId } from "@/lib/game";
import { useMapMarkup } from "@/lib/hooks/useMapMarkup";
import { messages } from "@/lib/i18n";
import { type AnswerStyle } from "@/lib/intro-preferences";
import { neighborIds } from "@/lib/neighbors";
import { isPackId } from "@/lib/packs";
import { type DemoMap, type DemoScene, type DemoStep, demoOptionName, demoScenes } from "@/lib/style-demo";


/** Sahne bu kadar kez oynar, sonra son adımda durur: ayar ekranında sürekli dönen bir şey göz yorar. */
const LOOPS = 3;

/**
 * Sahnenin adımı. Biçim değişince baştan oynar (bileşen biçimle anahtarlanır). Hareket azaltma açıksa doğrudan son adım
 * gösterilir: sahnenin anlattığı şey son karede de okunur.
 */
function useSceneStep(steps: DemoStep[]): DemoStep {
  const [state, setState] = useState({ index: 0, loop: 0, isStill: false });

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const timer = window.setTimeout(() => setState({ index: steps.length - 1, loop: LOOPS, isStill: true }), 0);
      return () => window.clearTimeout(timer);
    }
  }, [steps.length]);

  useEffect(() => {
    if (state.isStill) return;
    const isLast = state.index === steps.length - 1;
    if (isLast && state.loop >= LOOPS - 1) return;
    const timer = window.setTimeout(() => {
      setState((current) => (isLast ? { index: 0, loop: current.loop + 1, isStill: false } : { ...current, index: current.index + 1 }));
    }, steps[state.index].ms);
    return () => window.clearTimeout(timer);
  }, [state, steps]);

  return steps[state.index];
}

/**
 * Sorunun yazısı: dokunmada "Ankara nerede?", şıklıda "Bu hangi il?"; cevapta "✓ Konya". Komşulukta soru ("Hangisi Kayseri ile
 * komşudur?") cevaptan sonra da kalır: cevap şıkta ve haritada yeşil yanar, soru satırı sahnenin sonuna kadar neyin sorulduğunu söyler.
 */
function questionText(map: DemoMap, style: AnswerStyle, scene: DemoScene, isRevealed: boolean): string {
  const { demo, game, packs, provinces } = messages();
  if (style === "complete" && !isRevealed) return isPackId(map) ? packs[map].puzzle.whichName : provinces.whichName;
  if (style === "neighbors") return demo.neighborQuestion(locationName(map, scene.subject ?? ""));
  if (isRevealed) return `✓ ${locationName(map, scene.answer)}`;
  if (style === "tap") return demo.where(locationName(map, scene.answer));
  return isPackId(map) ? packs[map].marked.name : game.markedPrompt.turkey;
}

/** İllerin kutularının birleşimi, kenar payıyla: sahnenin haritası bu görünüme yakınlaşır. */
function focusBox(svg: SVGSVGElement, map: DemoMap, ids: string[]): string | null {
  const wanted = new Set(ids);
  let box: [number, number, number, number] | null = null;
  for (const location of svg.querySelectorAll<SVGGraphicsElement>(LOCATION_SELECTOR[map])) {
    const id = locationIdOf(location, map);
    if (!id || !wanted.has(normalizeLocationId(map, id))) continue;
    const { x, y, width, height } = location.getBBox();
    box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x + width), Math.max(box[3], y + height)] : [x, y, x + width, y + height];
  }
  if (!box) return null;
  const [left, top, right, bottom] = box;
  const pad = Math.max(right - left, bottom - top) * 0.04;
  return `${left - pad} ${top - pad} ${right - left + pad * 2} ${bottom - top + pad * 2}`;
}

/**
 * Oyna ekranında, soru biçimi kartlarının altında seçilen biçimin kısa animasyonu: haritada bir soru, varsa dört şık ve
 * cevap; tamamlamada boş bir parçaya dokunup adını seçmek. Kartlardaki tek satırlık açıklama "ne seçtim"i söylüyordu, "nasıl oynanır"ı göstermiyordu. Yanında biçimin
 * açıklaması yazar (Oyna'da komşulukta "bu tur kaydedilmez" de). Tanıtımdaki harita döngüsüyle aynı görsel dil: beyaz kart,
 * oyun haritasının renkleri, soru çipi. Ekran okuyucudan gizlidir; açıklama metni onlar için de okunur.
 */
export function StyleDemo({ map, style, hint }: { map: DemoMap; style: AnswerStyle; hint: string }) {
  const scene = demoScenes(map)[style];
  const step = useSceneStep(scene.steps);
  const { mapMarkup } = useMapMarkup(map);
  const mapRef = useRef<HTMLDivElement>(null);
  const fingerRef = useRef<HTMLDivElement>(null);
  const focusKey = scene.focus.join(",");

  // Harita sahnenin illerine yakınlaşır.
  useEffect(() => {
    const svg = mapRef.current?.querySelector("svg");
    if (!svg) return;
    const box = focusBox(svg, map, focusKey.split(","));
    if (box) svg.setAttribute("viewBox", box);
  }, [focusKey, map, mapMarkup]);

  // Adımın renkleri: işaretli, doğru (ve tamamlamada yerine oturmuş) ve komşu iller.
  useEffect(() => {
    const container = mapRef.current;
    if (!container) return;
    const neighbors = new Set(step.neighbors && scene.subject ? neighborIds(map, scene.subject) : []);
    const placed = new Set(step.placed);
    container.querySelectorAll<SVGGraphicsElement>(LOCATION_SELECTOR[map]).forEach((location) => {
      const id = normalizeLocationId(map, locationIdOf(location, map) ?? "");
      location.classList.toggle("map-marked", id === step.marked);
      location.classList.toggle("map-correct", id === step.correct || placed.has(id));
      location.classList.toggle("map-neighbor", neighbors.has(id));
    });
  }, [map, mapMarkup, scene.subject, step]);

  // Parmak: köşeden sorulan (tamamlamada boş parçaya) kayar ve dokunur. Konumu çizilen ilin ekrandaki kutusundan okunur.
  useEffect(() => {
    const finger = fingerRef.current;
    const container = mapRef.current;
    if (!finger || !container) return;
    if (!step.finger) {
      finger.style.opacity = "0";
      return;
    }
    const frame = container.getBoundingClientRect();
    const target = [...container.querySelectorAll<SVGGraphicsElement>(LOCATION_SELECTOR[map])].find(
      (location) => normalizeLocationId(map, locationIdOf(location, map) ?? "") === scene.answer,
    );
    const rect = target?.getBoundingClientRect();
    const isAtTarget = step.finger !== "start" && rect;
    finger.style.opacity = "1";
    finger.style.left = `${isAtTarget ? rect.left + rect.width / 2 - frame.left : frame.width * 0.92}px`;
    finger.style.top = `${isAtTarget ? rect.top + rect.height / 2 - frame.top : frame.height * 0.95}px`;
    finger.style.transform = `translate(-30%, -8%) scale(${step.finger === "tap" ? 0.85 : 1})`;
  }, [map, mapMarkup, scene.answer, step]);

  const isRevealed = Boolean(step.revealed);
  // Komşulukta soru satırı soru olarak kalır, yeşile dönmez.
  const isPillRevealed = isRevealed && style !== "neighbors";

  return (
    <div className="flex items-stretch gap-3 rounded-2xl border border-white/15 bg-white/5 p-2 lg:gap-5 lg:rounded-3xl lg:p-3">
      <div aria-hidden="true" className="relative h-28 w-[42%] max-w-56 shrink-0 overflow-hidden rounded-xl border-2 border-slate-200 bg-white sm:h-32 lg:h-40 lg:max-w-64 lg:rounded-2xl">
        {mapMarkup && <div className="map pointer-events-none absolute inset-1.5" dangerouslySetInnerHTML={{ __html: mapMarkup }} ref={mapRef} />}
        <div className="pointer-events-none absolute z-10 text-2xl opacity-0 drop-shadow-md transition-all duration-700 ease-out lg:text-3xl" ref={fingerRef}>
          👆
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 lg:gap-2.5">
        <p
          aria-hidden="true"
          className={`self-start rounded-full px-3 py-1 font-display text-sm leading-tight font-bold transition-colors lg:px-4 lg:text-lg ${
            isPillRevealed ? "bg-emerald-500 text-white" : "bg-cyan-50 text-cyan-800"
          }`}
        >
          {questionText(map, style, scene, isRevealed)}
        </p>
        {scene.options && (
          <div aria-hidden="true" className="grid grid-cols-2 gap-1 lg:grid-cols-4 lg:gap-2">
            {scene.options.map((id) => {
              const isPicked = step.picked === id;
              const tone = isRevealed
                ? id === scene.answer
                  ? "border-emerald-500 bg-emerald-400 text-emerald-950"
                  : "border-white/10 bg-white/10 text-white/40"
                : isPicked
                  ? "scale-95 border-amber-300 bg-amber-100 text-amber-950"
                  : "border-white/20 bg-white/90 text-slate-800";
              return (
                <span className={`truncate rounded-lg border-2 px-1.5 py-0.5 text-center text-xs font-bold transition-all duration-200 lg:py-1 lg:text-sm ${tone}`} key={id}>
                  {demoOptionName(locationName(map, id))}
                </span>
              );
            })}
          </div>
        )}
        <p className="text-xs leading-snug text-cyan-100/80 lg:text-sm">{hint}</p>
      </div>
    </div>
  );
}
