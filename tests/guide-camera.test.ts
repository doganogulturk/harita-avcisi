import { describe, expect, it } from "vitest";
import { blendView, type Frame, isSameView, placeView, toFrame, unionBox, wholeView } from "@/lib/guide-camera";

const turkey = { x: 0, y: -2, width: 1008, height: 447 };
const istanbul = { x: 122, y: 37, width: 102, height: 54 };
const FRAMES: Record<string, Frame> = {
  "dikey telefon": { width: 358, height: 480, top: 74, bottom: 10 },
  "dikey telefon, şıklarla": { width: 358, height: 380, top: 74, bottom: 118 },
  "yatay telefon": { width: 400, height: 290, top: 50, bottom: 10 },
  iPad: { width: 640, height: 640, top: 90, bottom: 10 },
};

describe("tanıtım haritasının kamerası", () => {
  it.each(Object.entries(FRAMES))("%s: yer boş alanın içinde ve dokunulacak kadar büyük", (_, frame) => {
    const view = placeView(istanbul, turkey, frame);
    expect(view.width / view.height).toBeCloseTo(frame.width / frame.height);
    const start = toFrame(istanbul, view, frame);
    const end = toFrame({ x: istanbul.x + istanbul.width, y: istanbul.y + istanbul.height }, view, frame);
    expect(start.x).toBeGreaterThanOrEqual(0);
    expect(end.x).toBeLessThanOrEqual(frame.width);
    expect(start.y).toBeGreaterThanOrEqual(frame.top);
    expect(end.y).toBeLessThanOrEqual(frame.height - frame.bottom);
    expect(Math.min(end.x - start.x, end.y - start.y)).toBeGreaterThan(30);
  });

  it("haritanın tamamı çip ile şıkların arasına sığar", () => {
    const frame = FRAMES["dikey telefon, şıklarla"];
    const view = wholeView(turkey, frame);
    expect(toFrame(turkey, view, frame).x).toBeGreaterThanOrEqual(0);
    expect(toFrame({ x: turkey.width, y: turkey.y }, view, frame).x).toBeLessThanOrEqual(frame.width);
    expect(toFrame(turkey, view, frame).y).toBeGreaterThanOrEqual(frame.top);
  });

  it("çok küçük yer (dünya haritasında İtalya) da dokunulacak kadar büyür", () => {
    const frame = FRAMES["dikey telefon"];
    const italy = { x: 435, y: 418, width: 20, height: 22 };
    const view = placeView(italy, { x: 30, y: 241, width: 784, height: 458 }, frame);
    expect((italy.width / view.width) * frame.width).toBeGreaterThan(55);
  });

  it("geçiş baştan sona gider", () => {
    const frame = FRAMES.iPad;
    const from = wholeView(turkey, frame);
    const to = placeView(istanbul, turkey, frame);
    expect(blendView(from, to, 0)).toEqual(from);
    expect(isSameView(blendView(from, to, 1), to)).toBe(true);
    expect(isSameView(null, to)).toBe(false);
    expect(unionBox([])).toBeNull();
    expect(unionBox([istanbul, { x: 300, y: 0, width: 10, height: 10 }])).toEqual({ x: 122, y: 0, width: 188, height: 91 });
  });
});
