"use client";

import { useEffect, useState } from "react";
import { locationName } from "@/lib/game";
import { messages } from "@/lib/i18n";
import { GuideMap } from "./GuideMap";
import { Burst, GuideSlide, QuestionPill } from "./GuideParts";

const CODE = "KOD123";
/** Düellonun on sorusu, büyük ve tanınan ülkeler; ikinci değer soruyu oyuncunun mu aldığı. Skor 6–4 biter. */
const QUESTIONS: [string, boolean][] = [
  ["br", true],
  ["jp", false],
  ["eg", true],
  ["ca", true],
  ["au", false],
  ["in", true],
  ["fr", false],
  ["ar", true],
  ["us", false],
  ["tr", true],
];
const MY_SCORE = QUESTIONS.filter(([, isMine]) => isMine).length;
/** Düello bu kadar kez oynar, sonra sonuçta durur. */
const LOOPS = 3;

/** Sahnenin bir karesi. `answered`: kaç sorunun sahibi belli. */
type Frame = { ms: number; letters: number; isJoined: boolean; count?: number; question?: number; answered: number; isOver?: boolean };

/** Kod yazılır, rakip katılır, 3-2-1, on soru (ilk ikisi okunacak kadar yavaş, sonrası hızlı), sonuç. */
const FRAMES: Frame[] = [
  { ms: 500, letters: 0, isJoined: false, answered: 0 },
  ...Array.from({ length: CODE.length }, (_, index) => ({ ms: index === CODE.length - 1 ? 1400 : 130, letters: index + 1, isJoined: false, answered: 0 })),
  { ms: 1200, letters: CODE.length, isJoined: true, answered: 0 },
  ...[3, 2, 1].map((count) => ({ ms: 550, letters: CODE.length, isJoined: true, count, answered: 0 })),
  ...QUESTIONS.flatMap((_, question) => {
    const isSlow = question < 2;
    const frame = { letters: CODE.length, isJoined: true, question };
    return [
      { ...frame, ms: isSlow ? 1000 : 560, answered: question },
      { ...frame, ms: isSlow ? 800 : 480, answered: question + 1 },
    ];
  }),
  { ms: 4500, letters: CODE.length, isJoined: true, question: QUESTIONS.length - 1, answered: QUESTIONS.length, isOver: true },
];

function Player({ name, initial, score, isRight = false, isHere = true }: { name: string; initial: string; score: number | null; isRight?: boolean; isHere?: boolean }) {
  const tone = !isHere ? "border-dashed border-cyan-100/45 bg-white/5" : isRight ? "border-orange-300 bg-orange-700" : "border-cyan-300 bg-cyan-700";
  return (
    <div className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl border-2 px-3 text-white max-[22.5rem]:gap-2 max-[22.5rem]:px-2 transition-colors duration-300 h-[4.75rem] low:h-14 short:h-11 lg:h-28 lg:px-5 ${isRight ? "flex-row-reverse text-right" : ""} ${tone}`}>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white font-display text-xl font-bold low:h-9 low:w-9 low:text-lg short:h-8 short:w-8 short:text-base lg:h-14 lg:w-14 lg:text-2xl ${isRight ? "text-orange-800" : "text-cyan-800"} ${isHere ? "" : "opacity-30"}`}>{initial}</span>
      <span className={`flex min-w-0 flex-col short:flex-1 short:items-center short:justify-between ${isRight ? "short:flex-row-reverse" : "short:flex-row"}`}>
        <span className="truncate text-sm leading-tight font-bold max-[22.5rem]:text-xs lg:text-lg">{name}</span>
        {score !== null && <span className="font-display text-4xl leading-none font-bold low:text-2xl short:text-2xl lg:text-5xl">{score}</span>}
      </span>
    </div>
  );
}

/** Tanıtımın son ekranı: düellonun tamamı birkaç saniyede. Kod gider, rakip katılır, skorlar canlı yükselir. */
export function GuideFriends({ isActive, onPlay }: { isActive: boolean; onPlay: () => void }) {
  const { duel, demo, guide, home } = messages();
  const [state, setState] = useState({ index: 0, loop: 0 });
  const frame = FRAMES[state.index];

  useEffect(() => {
    if (!isActive) return;
    const isLast = state.index === FRAMES.length - 1;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (isLast) return;
      const timer = window.setTimeout(() => setState({ index: FRAMES.length - 1, loop: LOOPS }), 0);
      return () => window.clearTimeout(timer);
    }
    if (isLast && state.loop >= LOOPS - 1) return;
    const timer = window.setTimeout(() => setState((current) => (isLast ? { index: 0, loop: current.loop + 1 } : { ...current, index: current.index + 1 })), FRAMES[state.index].ms);
    return () => window.clearTimeout(timer);
  }, [isActive, state]);

  const taken = QUESTIONS.slice(0, frame.answered);
  const mine = taken.filter(([, isMine]) => isMine).map(([id]) => id);
  const theirs = taken.filter(([, isMine]) => !isMine).map(([id]) => id);
  const isRacing = frame.question !== undefined;
  const [place, isPlaceMine] = QUESTIONS[frame.question ?? 0];
  const isAnswered = isRacing && frame.answered > (frame.question ?? 0);
  const question = frame.isOver
    ? guide.won(MY_SCORE, QUESTIONS.length - MY_SCORE)
    : isAnswered
      ? `✓ ${locationName("world", place)}`
      : demo.where(locationName("world", place));

  return (
    <GuideSlide
      footer={
        <button
          className="press play-breathe flex w-full cursor-pointer items-center justify-center gap-3 rounded-2xl border-2 border-emerald-300/70 bg-emerald-700 py-3 font-display text-3xl low:py-2 low:text-2xl leading-tight font-bold tracking-wide text-white uppercase [--press-edge:#064e3b] focus-visible:ring-4 focus-visible:ring-emerald-200 focus-visible:outline-none short:py-2 short:text-2xl lg:py-5 lg:text-4xl"
          onClick={onPlay}
          type="button"
        >
          <svg aria-hidden="true" className="h-7 w-7 lg:h-9 lg:w-9" fill="currentColor" viewBox="0 0 24 24">
            <path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2Z" />
          </svg>
          {home.play}
        </button>
      }
      texts={[{ title: guide.friendsTitle, body: guide.friendsBody }]}
      visual={
        <div aria-hidden="true" className="grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-3 low:gap-2 short:gap-2 lg:gap-4">
          <div className="flex gap-2.5 lg:gap-4">
            <Player initial={guide.youInitial} name={guide.you} score={isRacing ? mine.length : null} />
            <Player initial={guide.opponentInitial} isHere={frame.isJoined} isRight name={guide.opponent} score={isRacing ? theirs.length : null} />
          </div>
          <GuideMap className={isRacing ? "" : "guide-lobby"} focus={[]} map="world" paint={{ mine: isRacing ? mine : [], theirs: isRacing ? theirs : [] }}>
            <QuestionPill isHidden={!isRacing} key={isRacing ? "race" : "lobby"} text={question} tone={frame.isOver ? "right" : isAnswered ? (isPlaceMine ? "mine" : "theirs") : "ask"} />
            {!isRacing && frame.count === undefined && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-[#0b3a5b] low:gap-1.5 short:gap-2">
                <span className="text-sm font-bold lg:text-xl">{duel.code}</span>
                <span className="flex gap-1.5 lg:gap-2.5">
                  {[...CODE].map((letter, index) => (
                    <span className="flex h-14 w-[clamp(2.25rem,12cqw,3.25rem)] items-center justify-center rounded-xl bg-white font-display text-3xl font-bold shadow-[0_4px_0_rgb(11_58_91/0.2)] low:h-10 low:text-xl short:h-10 short:text-xl lg:h-16 lg:w-14" key={index}>
                      {index < frame.letters ? letter : ""}
                    </span>
                  ))}
                </span>
                <span className={`rounded-full px-4 py-2 text-sm font-bold text-white transition-colors low:py-1 short:py-1 lg:text-lg ${frame.isJoined ? "bg-emerald-700" : "bg-cyan-700"} ${frame.letters < CODE.length ? "invisible" : ""}`}>
                  {frame.isJoined ? `✓ ${guide.joined}` : guide.sendCode}
                </span>
              </div>
            )}
            {frame.count !== undefined && (
              <span className="guide-pop absolute inset-0 flex items-center justify-center font-display text-9xl font-bold text-[#0b3a5b] low:text-7xl short:text-7xl" key={frame.count}>
                {frame.count}
              </span>
            )}
            {frame.isOver && <Burst />}
          </GuideMap>
          <div className="flex justify-between gap-1.5">
            {QUESTIONS.map(([id, isMine], index) => (
              <span
                className={`h-7 max-w-10 flex-1 rounded-lg border-2 transition-colors duration-200 low:h-4 low:rounded short:h-4 short:rounded lg:h-9 ${isRacing && index < taken.length ? (isMine ? "border-transparent bg-cyan-400" : "border-transparent bg-orange-400") : "border-cyan-100/35"}`}
                key={id}
              />
            ))}
          </div>
        </div>
      }
    />
  );
}
