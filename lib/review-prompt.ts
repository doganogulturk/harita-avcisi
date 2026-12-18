"use client";

import { Capacitor } from "@capacitor/core";
import { InAppReview } from "@capacitor-community/in-app-review";

/**
 * Mağaza puanı isteği: Apple'ın ve Google'ın kendi puan penceresi (@capacitor-community/in-app-review). Pencerenin
 * gerçekten açılıp açılmayacağına sistem karar verir (Apple yılda en fazla üç kez gösterir); bizim kuralımız yalnızca
 * ne zaman sormayı denediğimiz:
 *
 * - İyi geçmiş bir turun sonunda (Oyna'da 10 sorudan en az 8 doğru, antrenmanda en az 10 cevap ve %80, ya da bitmiş
 *   bir "Haritayı tamamla"); kötü bir turun ardından sorulmaz.
 * - Oyuncu en az 3 tur bitirmiş ve en az 2 farklı gün oynamış olmalı; ilk açılışta sorulmaz.
 * - Son denemeden bu yana en az 120 gün geçmiş olmalı.
 *
 * Önce "beğendin mi?" diye sorup memnun olmayanı başka yere yönlendirmek yapılmaz: mağaza kurallarına aykırı. Sayılar
 * yalnızca bu cihazda tutulur, hiçbir yere gönderilmez. Sitede hiçbir şey yapmaz.
 */

const STORAGE_KEY = "harita-avcisi:review";
export const REVIEW_MIN_ROUNDS = 3;
export const REVIEW_MIN_DAYS = 2;
export const REVIEW_COOLDOWN_MS = 120 * 24 * 60 * 60 * 1000;
/** Sonuç ekranı ve kutlama önce görünsün; pencere biraz sonra açılır. */
const REVIEW_DELAY_MS = 1500;

export type ReviewState = {
  /** Bitirilen tur sayısı (kötü geçenler dahil). */
  rounds: number;
  /** Oynanan farklı günler (yerel tarih); en fazla REVIEW_MIN_DAYS tane tutulur. */
  days: string[];
  /** Son puan isteği denemesi (ms). */
  askedAt: number | null;
};

export type RoundOutcome = { correct: number; answered: number } | { completedMap: true };

const EMPTY: ReviewState = { rounds: 0, days: [], askedAt: null };

/** Tur iyi geçti mi: en az 10 cevapta %80 (Oyna'da 10'da 8; süre biterse sayılmaz), ya da bitmiş harita. */
export function isGoodRound(outcome: RoundOutcome): boolean {
  if ("completedMap" in outcome) return true;
  return outcome.answered >= 10 && outcome.correct / outcome.answered >= 0.8;
}

function localDay(now: number): string {
  const date = new Date(now);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

/** Bir tur bitti: sayılar güncellenir ve puan istenip istenmeyeceği döner. */
export function recordRound(state: ReviewState, outcome: RoundOutcome, now: number): { state: ReviewState; shouldAsk: boolean } {
  const day = localDay(now);
  const days = state.days.includes(day) ? state.days : [...state.days, day].slice(-REVIEW_MIN_DAYS);
  const next: ReviewState = { rounds: state.rounds + 1, days, askedAt: state.askedAt };
  const isEligible =
    next.rounds >= REVIEW_MIN_ROUNDS &&
    next.days.length >= REVIEW_MIN_DAYS &&
    (next.askedAt === null || now - next.askedAt >= REVIEW_COOLDOWN_MS) &&
    isGoodRound(outcome);
  if (isEligible) next.askedAt = now;
  return { state: next, shouldAsk: isEligible };
}

function readState(): ReviewState {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<ReviewState> | null;
    if (!parsed) return EMPTY;
    return {
      rounds: typeof parsed.rounds === "number" ? parsed.rounds : 0,
      days: Array.isArray(parsed.days) ? parsed.days.filter((day): day is string => typeof day === "string") : [],
      askedAt: typeof parsed.askedAt === "number" ? parsed.askedAt : null,
    };
  } catch {
    return EMPTY;
  }
}

/** Tur sonunda çağrılır (uygulamada); uygunsa kısa bir gecikmeyle sistemin puan penceresini ister. */
export function noteRoundForReview(outcome: RoundOutcome) {
  if (!Capacitor.isNativePlatform()) return;
  const { state, shouldAsk } = recordRound(readState(), outcome, Date.now());
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Depolama kapalıysa hiç sorulmaz: son deneme yazılamaz, yoksa her iyi turda sorulurdu.
    return;
  }
  if (!shouldAsk) return;
  window.setTimeout(() => {
    void InAppReview.requestReview().catch(() => {
      // Pencere açılamazsa bir sonraki uygun zamanı (120 gün sonra) bekler; oyunu etkilemez.
    });
  }, REVIEW_DELAY_MS);
}
