"use client";

import { useEffect, useState } from "react";
import { locationName } from "@/lib/game";
import { messages } from "@/lib/i18n";
import type { AnswerStyle } from "@/lib/intro-preferences";
import { demoOptionName, demoQuestion, demoScenes, type DemoMap } from "@/lib/style-demo";
import { StyleGlyph } from "../StylePicker";
import { GuideMap } from "./GuideMap";
import { Finger, fitText, GuideSlide, NextButton, QuestionPill } from "./GuideParts";

const STYLES: AnswerStyle[] = ["tap", "choose", "neighbors", "complete"];
/** Dört sahne bu kadar kez döner, sonra durur; karoya dokununca yeniden oynar. */
const ROUNDS = 3;
/** Kamera sahnenin yerine giderken geçen süre; ilk adım bu kadar uzar ki hareket bitmeden cevap gelmesin. */
const ARRIVE_MS = 400;

/** Karoların rengi: seçiliyken dolu zemin ve kenar, değilken simgenin rengi. */
const TONES: Record<AnswerStyle, { on: string; glyph: string }> = {
  tap: { on: "border-cyan-300 bg-cyan-700", glyph: "text-cyan-300" },
  choose: { on: "border-violet-300 bg-violet-600", glyph: "text-violet-300" },
  neighbors: { on: "border-amber-300 bg-amber-700", glyph: "text-amber-300" },
  complete: { on: "border-emerald-300 bg-emerald-700", glyph: "text-emerald-300" },
};

/**
 * Tanıtımın ikinci ekranı: dört soru biçimi, oyuncunun ülkesinde sırayla kendiliğinden oynar. Sahneler Oyna ekranındakilerle
 * aynıdır (lib/style-demo.ts). Karoya dokunan o biçimi baştan izler.
 */
export function GuideStyles({ map, isActive, onNext }: { map: DemoMap; isActive: boolean; onNext: () => void }) {
  const { guide, setup } = messages();
  const [state, setState] = useState({ style: 0, step: 0, round: 0 });
  const scenes = demoScenes(map);
  const style = STYLES[state.style];
  const scene = scenes[style];
  const step = scene.steps[state.step];
  const stepMs = step.ms + (state.step === 0 ? ARRIVE_MS : 0);
  const isLastStep = state.step === scene.steps.length - 1;

  useEffect(() => {
    if (!isActive) return;
    // Hareket azaltma açıksa sahne oynamaz: seçilen biçimin cevabı görünür.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (isLastStep) return;
      const timer = window.setTimeout(() => setState((current) => ({ ...current, step: scene.steps.length - 1 })), 0);
      return () => window.clearTimeout(timer);
    }
    const isLastStyle = state.style === STYLES.length - 1;
    if (isLastStep && isLastStyle && state.round === ROUNDS - 1) return;
    const timer = window.setTimeout(() => {
      setState((current) => {
        if (!isLastStep) return { ...current, step: current.step + 1 };
        return { style: (current.style + 1) % STYLES.length, step: 0, round: current.round + (isLastStyle ? 1 : 0) };
      });
    }, stepMs);
    return () => window.clearTimeout(timer);
  }, [isActive, isLastStep, scene.steps.length, state, stepMs]);

  const labels: Record<AnswerStyle, string> = { tap: setup.styleTap, choose: setup.styleChoose, neighbors: setup.styleNeighbors, complete: setup.styleComplete };
  const hints: Record<AnswerStyle, string> = { tap: setup.styleTapHint, choose: setup.styleChooseHint, neighbors: guide.neighborsHint, complete: setup.styleCompleteHint };
  const isRevealed = Boolean(step.revealed);
  // Komşulukta soru satırı soru olarak kalır, yeşile dönmez.
  const isPillRight = isRevealed && style !== "neighbors";
  // Komşulukta konu ve cevap, tamamlamada boş duran iki parça birlikte görünür.
  const focus = style === "neighbors" ? [scene.subject ?? "", scene.answer] : style === "complete" ? (scene.options ?? []) : [scene.answer];

  return (
    <GuideSlide
      choices={
        <div aria-label={guide.stylesLabel} className="grid grid-cols-4 gap-2 max-[22.5rem]:gap-1.5 short:grid-cols-2 lg:gap-3" role="group">
          {STYLES.map((id, index) => {
            const isOn = id === style;
            return (
              <button
                aria-pressed={isOn}
                className={`relative flex min-w-0 cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl border-2 px-0.5 pt-2 pb-2.5 [container-type:inline-size] text-white transition-colors focus-visible:ring-4 focus-visible:ring-cyan-300 focus-visible:outline-none short:flex-row short:gap-1.5 short:pt-1.5 short:pb-2 lg:pt-4 lg:pb-5 ${isOn ? TONES[id].on : "border-white/15 bg-white/[0.08] hover:bg-white/[0.13]"}`}
                key={id}
                onClick={() => setState({ style: index, step: 0, round: 0 })}
                type="button"
              >
                <StyleGlyph className={`h-7 w-7 short:h-5 short:w-5 lg:h-9 lg:w-9 ${isOn ? "" : TONES[id].glyph}`} id={id} />
                <span className="max-w-full truncate font-bold tracking-tight [--reserved:0px] [--size:0.8125rem] short:[--reserved:2rem] short:[--size:0.875rem] lg:[--size:1.125rem]" style={fitText(Object.values(labels), "var(--reserved)")}>
                  {labels[id]}
                </span>
                {isOn && isActive && (
                  <span
                    aria-hidden="true"
                    className="guide-fill absolute inset-x-0 bottom-0 h-1 bg-white/75"
                    key={`${state.round}-${state.style}`}
                    style={{ animationDuration: `${scene.steps.reduce((sum, { ms }) => sum + ms, ARRIVE_MS)}ms` }}
                  />
                )}
              </button>
            );
          })}
        </div>
      }
      current={state.style}
      footer={<NextButton className="w-full" label={guide.next} onClick={onNext} />}
      texts={STYLES.map((id) => ({ title: guide.stylesTitle, body: hints[id] }))}
      visual={
        <GuideMap
          fill={focus.length > 1 ? 0.72 : undefined}
          focus={focus}
          map={map}
          paint={{
            marked: step.marked,
            correct: step.correct,
            neighborsOf: step.neighbors ? scene.subject : undefined,
            empty: style === "complete" ? scene.options : undefined,
          }}
        >
          <QuestionPill key={style} text={demoQuestion(map, style, scene, isRevealed)} tone={isPillRight ? "right" : "ask"} />
          {step.finger && <Finger at={step.finger === "start" ? "corner" : scene.answer} move={step.finger === "tap" ? "press" : "slide"} />}
          {style === "complete" && isRevealed && (
            <span aria-hidden="true" className="guide-pop pointer-events-none absolute z-10" data-at={scene.answer}>
              <span className="block -translate-x-1/2 -translate-y-1/2 font-display text-lg font-bold whitespace-nowrap text-emerald-900 lg:text-2xl">{demoOptionName(locationName(map, scene.answer))}</span>
            </span>
          )}
          {scene.options && (
            <div aria-hidden="true" className={`guide-rise pointer-events-none absolute inset-x-3 bottom-3 grid grid-cols-2 gap-2 lg:inset-x-5 lg:bottom-5 ${scene.options.length > 2 ? "short:grid-cols-4 short:gap-1.5" : ""}`} data-bottom="" key={`options-${style}`}>
              {scene.options.map((id) => {
                const isPicked = step.picked === id;
                const tone = isRevealed
                  ? isPicked
                    ? "border-emerald-700 bg-emerald-400 text-emerald-950"
                    : "border-sky-950/15 bg-white/60 text-[#3f6076]"
                  : isPicked
                    ? "scale-95 border-amber-500 bg-amber-100 text-sky-950"
                    : "border-sky-950/15 bg-white text-sky-950";
                return (
                  <span className={`rounded-xl border-2 [container-type:inline-size] px-1 py-2 text-center leading-snug font-bold transition-all duration-200 [--size:1rem] low:py-1 low:[--size:0.875rem] short:px-0.5 short:py-1 short:[--size:0.875rem] lg:py-3 lg:[--size:1.25rem] ${tone}`} key={id}>
                    <span className="block truncate" style={fitText(scene.options?.map((option) => demoOptionName(locationName(map, option))) ?? [], "0px")}>
                      {demoOptionName(locationName(map, id))}
                    </span>
                  </span>
                );
              })}
            </div>
          )}
        </GuideMap>
      }
    />
  );
}
