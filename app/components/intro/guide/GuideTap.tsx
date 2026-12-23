"use client";

import { useEffect, useState } from "react";
import { GAME_DURATION_SECONDS, locationName, QUESTIONS_PER_ROUND } from "@/lib/game";
import { vibrate } from "@/lib/haptics";
import { useMapMarkup } from "@/lib/hooks/useMapMarkup";
import { messages } from "@/lib/i18n";
import { playSound, primeSound } from "@/lib/sound";
import { DEMO_PLACES, type DemoMap } from "@/lib/style-demo";
import { CAMERA_MS, GuideMap } from "./GuideMap";
import { Burst, Finger, GuideSlide, NextButton, QuestionPill } from "./GuideParts";
import { StyleGlyph } from "../StylePicker";

/** Haritanın tamamı bu kadar görünür, sonra sorulan yere yakınlaşır. */
const WHOLE_MS = 700;
/** Oyuncu bu kadar beklerse parmak yeri gösterir; tanıtımda kimse takılıp kalmasın. */
const HINT_MS = 5000;
const WRONG_MS = 1200;

/** "whole": haritanın tamamı. "moving": yere yakınlaşıyor. "asking": soru duruyor. "found": bulundu. */
type State = { index: number; phase: "whole" | "moving" | "asking" | "found"; wrong: string | null; isHinting: boolean };

/**
 * Tanıtımın ilk ekranı: oyunun kendisi, tek soru. Oyuncu kendi ülkesinin en bilinen yerini haritada kendisi bulur; doğruda yer
 * yeşil yanar, ses ve titreşim gelir. Yanlışta dokunduğu yerin adı görünür ve yeniden dener.
 */
export function GuideTap({ map, isActive, onNext }: { map: DemoMap; isActive: boolean; onNext: () => void }) {
  const { guide, demo } = messages();
  const { mapMarkup, mapError } = useMapMarkup(map);
  const [state, setState] = useState<State>({ index: 0, phase: "whole", wrong: null, isHinting: false });
  const { quiz } = DEMO_PLACES[map];
  const target = quiz[state.index % quiz.length];
  const isReady = mapMarkup !== null && isActive;
  const isAsking = state.phase === "asking";
  const isFound = state.phase === "found";

  useEffect(() => primeSound(), []);

  useEffect(() => {
    if (!isReady || state.phase === "found") return;
    const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const later = (ms: number, change: Partial<State>) => {
      const timer = window.setTimeout(() => setState((current) => ({ ...current, ...change })), ms);
      return () => window.clearTimeout(timer);
    };
    if (state.phase === "whole") return later(isStill ? 0 : WHOLE_MS, { phase: "moving" });
    if (state.phase === "moving") return later(isStill ? 0 : CAMERA_MS, { phase: "asking" });
    if (state.wrong) return later(WRONG_MS, { wrong: null, isHinting: true });
    if (!state.isHinting) return later(HINT_MS, { isHinting: true });
  }, [isReady, state.isHinting, state.phase, state.wrong]);

  const tap = (id: string) => {
    if (!isAsking) return;
    const isRight = id === target;
    vibrate(isRight ? "correct" : "incorrect");
    playSound(isRight ? "correct" : "incorrect");
    setState((current) => ({ ...current, phase: isRight ? "found" : "asking", wrong: isRight ? null : id, isHinting: false }));
  };
  const askAnother = () => setState((current) => ({ index: current.index + 1, phase: "moving", wrong: null, isHinting: false }));

  const name = locationName(map, target);
  return (
    <GuideSlide
      current={isFound ? 1 : 0}
      footer={
        // Harita inemediyse (bağlantı yok) oyuncu yine de ilerleyebilsin. İki hâlin boyu aynıdır: cevapta harita kaymasın.
        isFound || mapError ? (
          <div className="guide-rise flex h-14 gap-3 short:h-11 lg:h-[4.5rem]">
            {isFound && (
              <button
                className="min-w-0 flex-1 cursor-pointer rounded-2xl border-2 border-white/35 bg-white/10 px-3 text-base leading-tight font-bold text-white transition hover:bg-white/15 focus-visible:ring-4 focus-visible:ring-cyan-300 focus-visible:outline-none short:text-sm lg:text-xl"
                onClick={askAnother}
                type="button"
              >
                {guide.another}
              </button>
            )}
            <NextButton className="flex-[1.25]" label={guide.next} onClick={onNext} />
          </div>
        ) : (
          <p className="flex h-14 items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-cyan-100/45 px-4 font-bold text-cyan-100 short:h-11 lg:h-[4.5rem] lg:text-xl">
            <StyleGlyph className="h-6 w-6 shrink-0" id="tap" />
            {guide.tapPrompt}
          </p>
        )
      }
      texts={[
        { title: guide.tapTitle, body: guide.tapBody },
        { title: guide.foundTitle, body: guide.foundBody(QUESTIONS_PER_ROUND, GAME_DURATION_SECONDS) },
      ]}
      visual={
        <GuideMap focus={state.phase === "whole" ? [] : [target]} label={messages().mapLabels[map]} map={map} onTap={tap} paint={{ correct: isFound ? target : undefined, incorrect: state.wrong ?? undefined }}>
          {/* Çip baştan yerindedir (görünmez): kamera ona yer ayırır, belirince harita kaymaz. */}
          <QuestionPill isHidden={!isAsking && !isFound} isShaking={state.wrong !== null} key={`${state.index}-${isAsking || isFound}`} text={isFound ? `✓ ${name}` : demo.where(name)} tone={isFound ? "right" : "ask"} />
          {isFound && <Burst at={target} text="+1" />}
          {isAsking && state.isHinting && !state.wrong && <Finger at={target} move="tap" />}
          {state.wrong && (
            <span aria-live="polite" className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-800 px-3 py-1.5 text-sm font-bold whitespace-nowrap text-white shadow-lg lg:text-lg" data-at={state.wrong} data-keep="">
              {guide.wrongPlace(locationName(map, state.wrong))}
            </span>
          )}
        </GuideMap>
      }
    />
  );
}
