import { describe, expect, it } from "vitest";
import { isGoodRound, recordRound, REVIEW_COOLDOWN_MS, type ReviewState } from "@/lib/review-prompt";

const DAY = 24 * 60 * 60 * 1000;
const START = new Date(2026, 11, 1, 12).getTime();
const good = { correct: 9, answered: 10 };
const bad = { correct: 4, answered: 10 };

/** Sırayla turlar oynatır; her turun (zaman, sonuç) çiftinde sorulup sorulmadığını döndürür. */
function play(rounds: [number, Parameters<typeof recordRound>[1]][], from: ReviewState = { rounds: 0, days: [], askedAt: null }) {
  let state = from;
  return rounds.map(([now, outcome]) => {
    const result = recordRound(state, outcome, now);
    state = result.state;
    return result.shouldAsk;
  });
}

describe("puan isteği", () => {
  it("iyi tur: 10'da 8, antrenmanda en az 10 cevapta %80, bitmiş harita", () => {
    expect(isGoodRound({ correct: 8, answered: 10 })).toBe(true);
    expect(isGoodRound({ correct: 7, answered: 10 })).toBe(false);
    expect(isGoodRound({ correct: 6, answered: 6 })).toBe(false);
    expect(isGoodRound({ correct: 20, answered: 25 })).toBe(true);
    expect(isGoodRound({ completedMap: true })).toBe(true);
  });

  it("ilk gün ne kadar iyi oynanırsa oynansın sorulmaz", () => {
    expect(play([[START, good], [START + 1000, good], [START + 2000, good], [START + 3000, good]])).toEqual([false, false, false, false]);
  });

  it("üç tur ve iki farklı günden sonra iyi turda bir kez sorulur", () => {
    expect(play([[START, good], [START + 1000, bad], [START + DAY, bad], [START + DAY + 1000, good], [START + DAY + 2000, good]])).toEqual([
      false,
      false,
      false,
      true,
      false,
    ]);
  });

  it("kötü turdan sonra sorulmaz, 120 gün geçmeden yeniden sorulmaz", () => {
    const asked: ReviewState = { rounds: 10, days: ["2026-12-1", "2026-12-2"], askedAt: START };
    expect(play([[START + DAY, good], [START + REVIEW_COOLDOWN_MS - 1, good]], asked)).toEqual([false, false]);
    expect(play([[START + REVIEW_COOLDOWN_MS, bad], [START + REVIEW_COOLDOWN_MS + 1, good]], asked)).toEqual([false, true]);
  });
});
