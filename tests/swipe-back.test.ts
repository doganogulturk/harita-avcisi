import { describe, expect, it } from "vitest";
import { moveSwipe, startSwipe, SWIPE_EDGE, SWIPE_TRIGGER, swipeProgress } from "@/lib/swipe-back";

describe("kenardan kaydırarak geri", () => {
  it("yalnız sol kenar şeridinde başlar", () => {
    expect(startSwipe(SWIPE_EDGE, 300)).not.toBeNull();
    expect(startSwipe(SWIPE_EDGE + 1, 300)).toBeNull();
  });

  it("sağa yatay hareket etkinleşir, eşikte tamamlanır", () => {
    const track = startSwipe(4, 300)!;
    expect(moveSwipe(track, 10, 302)).toBe("pending");
    expect(moveSwipe(track, 30, 305)).toBe("active");
    expect(swipeProgress(track, 4 + SWIPE_TRIGGER / 2)).toBeCloseTo(0.5);
    expect(swipeProgress(track, 4 + SWIPE_TRIGGER + 40)).toBe(1);
    // Etkinleştikten sonra parmak eğilse de hareket sürer.
    expect(moveSwipe(track, 60, 380)).toBe("active");
  });

  it("dikey kaydırma ve sola hareket iptal eder", () => {
    expect(moveSwipe(startSwipe(4, 300)!, 12, 330)).toBe("cancelled");
    const left = startSwipe(20, 300)!;
    expect(moveSwipe(left, 5, 300)).toBe("cancelled");
    // Çapraz ama ağırlıkla dikey: liste kaydırması.
    expect(moveSwipe(startSwipe(4, 300)!, 20, 318)).toBe("cancelled");
  });
});
