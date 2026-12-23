"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { GameMap } from "../GameMap";
import { CodeBadge, PlateBadge } from "../GameTopBar";
import { useMapMarkup } from "@/lib/hooks/useMapMarkup";
import {
  DUEL_QUESTION_MS,
  DUEL_QUESTIONS,
  DUEL_REVEAL_MS,
  answerOf,
  duelChoice,
  duelSides,
  locationLabel,
  questionForLocation,
  type DuelAnswer,
  type DuelPlayer,
  type DuelState,
} from "@/lib/duel";
import { flagUrl, isFlagChoice, isPlateChoice, normalizeLocationId, questionName } from "@/lib/game";
import { messages } from "@/lib/i18n";
import { capitalQuestionText, codeQuestionText, locationCode, questionCapital } from "@/lib/mode-text";
import { DuelAvatar, TONE_TEXT, type DuelTone } from "./DuelParts";
import { provinceCity } from "@/lib/province-names";

/** Sunucu saatine göre akan saat; geri sayım ve kalan süre bununla çizilir. */
function useServerClock(serverNow: () => number) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(serverNow()), 100);
    return () => window.clearInterval(timer);
  }, [serverNow]);
  return now;
}

function formatSeconds(ms: number): string {
  return messages().duel.seconds(ms);
}

const CHIP_TONE: Record<DuelTone, string> = {
  me: "border-sky-200 bg-sky-50",
  opponent: "border-orange-200 bg-orange-50",
};

/** Oyuncunun o sorudaki durumu: düşünüyor, cevapladı (yeri gizli) ya da soru bittikten sonra cevabı. */
function answerStatus(state: DuelState, answer: DuelAnswer | undefined, isEnded: boolean, isMe: boolean, isCountdown: boolean): string {
  const text = messages().duel;
  if (isCountdown) return text.ready;
  if (!answer) return isEnded ? text.noAnswer : text.thinking;
  if (!isEnded || answer.selected === null) return isMe ? text.youAnswered : text.answered;
  const label = locationLabel(state.game_mode, state.variant, answer.selected);
  return answer.correct ? `✓ ${label} · ${formatSeconds(answer.response_ms ?? 0)}` : `✗ ${label}`;
}

/** Dar ekranda (dikey telefon) kutu daha sıkışıktır: kenar boşluğu ve puan küçülür, ad ve durum kısalır. */
function ScoreChip({ player, tone, status, gained, isCompact = false }: { player: DuelPlayer; tone: DuelTone; status: string; gained: number; isCompact?: boolean }) {
  const isOpponent = tone === "opponent";
  return (
    <div
      className={`flex min-w-0 items-center rounded-2xl border-2 ${isCompact ? "gap-1.5 px-2 py-1" : "gap-2 px-3 py-1.5 lg:gap-3 lg:px-4 lg:py-2"} ${CHIP_TONE[tone]} ${isOpponent ? "flex-row-reverse" : ""}`}
    >
      <DuelAvatar avatar={player.avatar} name={player.name} tone={tone} />
      <div className={`min-w-0 flex-1 ${isOpponent ? "text-right" : ""}`}>
        <p className="truncate text-sm font-bold text-slate-900">{player.name}</p>
        <p className="truncate text-xs text-slate-500">{status}</p>
      </div>
      <span className={`relative shrink-0 font-display font-bold tabular-nums ${isCompact ? "text-2xl" : "text-3xl lg:text-4xl"} ${TONE_TEXT[tone]}`}>
        {player.score}
        {gained > 0 && (
          <span className={`absolute -top-2 ${isOpponent ? "-left-5" : "-right-5"} rounded-full bg-emerald-500 px-1.5 text-xs text-white`}>+{gained}</span>
        )}
      </span>
    </div>
  );
}

/**
 * Sorunun kalan süresi: ortada saniye, çevresinde süreyle birlikte kısalan halka. Son 5 saniyede kırmızıya döner. Saat
 * 100 ms'de bir güncellendiği için halka aradaki farkı kısa bir geçişle kapatır, takılmadan akar.
 */
function CountdownRing({ remainingMs }: { remainingMs: number }) {
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const isUrgent = remainingMs <= 5000;
  return (
    <span className={`relative flex h-9 w-9 shrink-0 items-center justify-center lg:h-10 lg:w-10 ${isUrgent ? "text-rose-600" : "text-cyan-700"}`}>
      <svg aria-hidden="true" className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 36 36">
        <circle className="stroke-slate-200" cx="18" cy="18" fill="none" r={radius} strokeWidth="3" />
        <circle
          className={`transition-[stroke-dashoffset] duration-100 ease-linear ${isUrgent ? "stroke-rose-500" : "stroke-cyan-500"}`}
          cx="18"
          cy="18"
          fill="none"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - remainingMs / DUEL_QUESTION_MS)}
          strokeLinecap="round"
          strokeWidth="3"
        />
      </svg>
      <span className="relative font-display text-sm font-bold tabular-nums">{Math.ceil(remainingMs / 1000)}</span>
    </span>
  );
}

/** Düellodan çıkış; rakip 30 saniye beklenir, dönülmezse hükmen kaybedilir. */
function ExitButton({ onExit }: { onExit: () => void }) {
  return (
    <button
      aria-label={messages().duel.exit}
      className="hit-area flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/25 text-white/80 transition hover:border-rose-300 hover:bg-white/10 hover:text-rose-200 lg:h-9 lg:w-9"
      onClick={onExit}
      title={messages().duel.exitTitle}
      type="button"
    >
      <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
        <path d="M14 20H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h8M17 16l4-4-4-4M21 12H10" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

/** Soru bitince çıkan bildirim: kim kaptı, kim bildi. */
function revealMessage(state: DuelState, mine: DuelAnswer | undefined, theirs: DuelAnswer | undefined, opponentName: string): { text: string; tone: DuelTone | null } {
  const myPoints = mine?.points ?? 0;
  const theirPoints = theirs?.points ?? 0;
  const text = messages().duel;
  if (myPoints === 0 && theirPoints === 0) return { text: text.nobody, tone: null };
  if (state.rule === "snatch") return myPoints > 0 ? { text: text.youSnatched, tone: "me" } : { text: text.theySnatched(opponentName), tone: "opponent" };
  if (mine?.correct && theirs?.correct) {
    return myPoints > theirPoints ? { text: text.bothYouFaster, tone: "me" } : { text: text.bothTheyFaster(opponentName), tone: "opponent" };
  }
  return myPoints > 0 ? { text: text.youGot, tone: "me" } : { text: text.theyGot(opponentName), tone: "opponent" };
}

const BANNER_TONE: Record<DuelTone | "none", string> = {
  me: "bg-sky-500 shadow-sky-500/30",
  opponent: "bg-orange-500 shadow-orange-500/30",
  none: "bg-slate-600 shadow-slate-600/30",
};

type DuelGameProps = {
  state: DuelState;
  serverNow: () => number;
  onAnswer: (position: number, selected: string) => void;
  onExit: () => void;
};

export function DuelGame({ state, serverNow, onAnswer, onExit }: DuelGameProps) {
  const now = useServerClock(serverNow);
  const { mapMarkup, mapError } = useMapMarkup(state.game_mode);
  // Tıklama, sunucunun cevabı gelmeden işaretlensin diye beklemedeki cevap.
  const [pending, setPending] = useState<{ position: number; location: string } | null>(null);

  const { me, opponent } = duelSides(state);
  if (!me || !opponent) return null;

  const mode = state.game_mode;
  const choice = duelChoice(mode, state.variant);
  const position = state.question_index;
  const startedAt = state.question_started_at ? Date.parse(state.question_started_at) : 0;
  const endedAt = state.question_ended_at ? Date.parse(state.question_ended_at) : null;
  const isCountdown = now < startedAt;
  const isEnded = endedAt !== null;
  const location = state.questions.find((item) => item.position === position)?.location;
  const question = location ? questionForLocation(mode, location) : undefined;
  // Başkent (dünyada ülkenin, pakette bölümün merkezi) ve kod turunda sorunun gösterdiği; diğer turlarda yok.
  const capital = questionCapital(choice, question);
  const code = location ? locationCode(choice, location) : undefined;

  const mine = answerOf(state, position, me.id);
  const theirs = answerOf(state, position, opponent.id);
  const myLocation = mine?.selected ?? (pending?.position === position ? pending.location : null);
  const canAnswer = !isCountdown && !isEnded && !myLocation && question !== undefined;

  const remainingMs = Math.max(0, startedAt + DUEL_QUESTION_MS - now);
  const nextInSeconds = endedAt ? Math.max(0, Math.ceil((endedAt + DUEL_REVEAL_MS - now) / 1000)) : 0;
  const reveal = isEnded ? revealMessage(state, mine, theirs, opponent.name) : null;
  const countdown = isEnded
    ? `${position + 1 >= DUEL_QUESTIONS ? messages().game.results : messages().game.nextQuestion} · ${messages().common.seconds(nextInSeconds)}`
    : null;

  const select = (locationId: string) => {
    if (!canAnswer) return;
    const selected = normalizeLocationId(mode, locationId);
    setPending({ position, location: selected });
    onAnswer(position, selected);
  };

  // Soru, ilerleme ve sorunun kalan süresi; dikeyde ayrı şeritte, yatayda üst barın ortasında.
  const questionArea = (
    <>
      <p className="text-[10px] font-semibold tracking-[0.2em] text-slate-400 uppercase lg:text-xs">
        {messages().duel.question(Math.min(position + 1, DUEL_QUESTIONS), DUEL_QUESTIONS)}
      </p>
      <div className="flex min-w-0 items-center gap-2 lg:gap-3">
        {isCountdown || !question || !location ? (
          <h1 className="font-display text-2xl font-bold text-slate-400 lg:text-3xl">{messages().duel.getReady}</h1>
        ) : isFlagChoice(choice) && "code" in question ? (
          <>
            <h1 className="sr-only">{messages().game.flagQuestion}</h1>
            <Image
              alt={messages().game.flagAlt}
              className="h-9 w-auto rounded-sm border border-slate-200 shadow-sm lg:h-11"
              height={44}
              key={question.code}
              src={flagUrl(question.code)}
              unoptimized
              width={59}
            />
            {isEnded && <span className="truncate font-display text-xl font-bold text-cyan-700 lg:text-2xl">{questionName(question)}</span>}
          </>
        ) : capital ? (
          <>
            <span aria-hidden="true" className="shrink-0 text-xl lg:text-2xl">
              🏛️
            </span>
            <h1 className="min-w-0 truncate font-display text-2xl font-bold text-cyan-700 lg:text-3xl">
              <span className="sr-only">{capitalQuestionText(mode).before}</span>
              {capital}
              <span className="sr-only">{capitalQuestionText(mode).after}</span>
            </h1>
            {isEnded && <span className="shrink-0 truncate font-display text-xl font-bold text-slate-500 lg:text-2xl">· {questionName(question)}</span>}
          </>
        ) : isPlateChoice(choice) && "plate" in question ? (
          <>
            <h1 className="sr-only">{messages().game.plateQuestion}</h1>
            <PlateBadge key={question.plate} plate={question.plate} />
            {isEnded && <span className="truncate font-display text-xl font-bold text-cyan-700 lg:text-2xl">{provinceCity(question.plate)}</span>}
          </>
        ) : code ? (
          <>
            <h1 className="sr-only">{codeQuestionText(mode)}</h1>
            <CodeBadge code={code} key={code} />
            {isEnded && <span className="truncate font-display text-xl font-bold text-cyan-700 lg:text-2xl">{questionName(question)}</span>}
          </>
        ) : (
          <h1 className="truncate font-display text-2xl font-bold text-cyan-700 lg:text-3xl">{questionName(question)}</h1>
        )}
        {!isCountdown && !isEnded && question && <CountdownRing remainingMs={remainingMs} />}
      </div>
    </>
  );

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden bg-white">
      {/* Koyu deniz zemininde oyun göstergesi (tek kişilik oyundaki GameTopBar ile aynı dil): oyuncu kutuları ve soru beyaz
          kartlarda. */}
      <header className="shrink-0 bg-[#0b3a5b]">
        {/* Dikey telefon: üstte çıkış ve iki oyuncu, altta tam genişlikte soru şeridi. Tek satırda oyuncu kutuları soruyla
            üst üste biniyordu. */}
        <div className="px-3 pt-2 pb-2 sm:hidden">
          <div className="flex items-center gap-2">
            <ExitButton onExit={onExit} />
            <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
              <ScoreChip gained={isEnded ? (mine?.points ?? 0) : 0} isCompact player={me} status={answerStatus(state, mine, isEnded, true, isCountdown)} tone="me" />
              <ScoreChip
                gained={isEnded ? (theirs?.points ?? 0) : 0}
                isCompact
                player={opponent}
                status={answerStatus(state, theirs, isEnded, false, isCountdown)}
                tone="opponent"
              />
            </div>
          </div>
          <div className="mt-2 flex min-h-14 flex-col items-center justify-center rounded-2xl border-b-4 border-slate-300 bg-white px-3 py-1.5">
            {questionArea}
            {countdown && <p className="mt-0.5 text-xs font-bold text-cyan-800 tabular-nums">{countdown}</p>}
          </div>
        </div>

        {/* Yatay ekran ve masaüstü: tek satır, soru ortada. */}
        <div className="hidden grid-cols-[1fr_auto_1fr] items-center gap-3 px-3 py-2 sm:grid lg:gap-6 lg:px-5 lg:py-3">
          <div className="flex min-w-0 items-center gap-2">
            <ExitButton onExit={onExit} />
            <ScoreChip gained={isEnded ? (mine?.points ?? 0) : 0} player={me} status={answerStatus(state, mine, isEnded, true, isCountdown)} tone="me" />
          </div>

          <div className="flex min-w-0 flex-col items-center rounded-2xl border-b-4 border-slate-300 bg-white px-4 py-1 lg:px-6 lg:py-1.5">{questionArea}</div>

          <div className="flex min-w-0 justify-end">
            <ScoreChip
              gained={isEnded ? (theirs?.points ?? 0) : 0}
              player={opponent}
              status={answerStatus(state, theirs, isEnded, false, isCountdown)}
              tone="opponent"
            />
          </div>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1">
        <GameMap
          answerState={isEnded ? (mine?.correct ? "correct" : "incorrect") : null}
          isInteractive
          mapError={mapError}
          mapMarkup={mapMarkup}
          mode={mode}
          onSelect={select}
          opponentLocation={theirs?.selected ?? null}
          pendingLocation={myLocation}
          question={isCountdown ? undefined : question}
          selectedLocation={mine?.selected ?? null}
        />

        {isCountdown && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-white/60 backdrop-blur-[2px]">
            <p className="font-display text-xl font-bold tracking-[0.2em] text-slate-500 uppercase">{messages().duel.starting}</p>
            <p className="font-display text-9xl font-bold text-cyan-600 tabular-nums" key={Math.ceil((startedAt - now) / 1000)}>
              {Math.max(1, Math.ceil((startedAt - now) / 1000))}
            </p>
          </div>
        )}

        {/* Haritanın üst ortası: kim kaptı / kim bildi, altında sonraki soruya geri sayım. Dikey telefonda geri sayım soru
            şeridinde durur. */}
        {reveal && (
          <div aria-live="polite" className="pointer-events-none absolute inset-x-0 top-4 z-10 flex flex-col items-center gap-2 lg:top-6">
            <p
              className={`max-w-[90%] rounded-2xl px-5 py-2.5 text-center font-display text-lg font-bold text-white shadow-xl lg:px-6 lg:py-3 lg:text-2xl ${BANNER_TONE[reveal.tone ?? "none"]}`}
            >
              {reveal.text}
            </p>
            {countdown && (
              <p className="rounded-full border border-cyan-200 bg-white/90 px-3.5 py-1 text-xs font-bold whitespace-nowrap text-cyan-800 tabular-nums shadow-sm backdrop-blur max-sm:hidden lg:px-4 lg:py-1.5 lg:text-sm">
                {countdown}
              </p>
            )}
          </div>
        )}

        {isEnded && (
          <div className="pointer-events-none absolute bottom-3 left-3 flex flex-col gap-1.5 rounded-2xl bg-white/90 p-3 text-xs shadow-lg backdrop-blur portrait-phone:bottom-14 lg:bottom-6 lg:left-6 lg:p-4 lg:text-sm">
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-emerald-400" /> {messages().duel.legendCorrect}
            </span>
            {mine && !mine.correct && (
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-rose-400" /> {messages().duel.legendMine}
              </span>
            )}
            {theirs && (
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full border-2 border-orange-600 bg-orange-300" /> {messages().duel.legendTheirs(opponent.name)}
              </span>
            )}
          </div>
        )}


        {!opponent.online && (
          <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 rounded-xl bg-amber-100 px-4 py-2 text-sm font-semibold text-amber-800 shadow">
            {messages().duel.opponentOffline(opponent.name)}
          </div>
        )}
      </div>
    </section>
  );
}
