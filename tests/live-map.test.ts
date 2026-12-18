import { describe, expect, it } from "vitest";
import { LIVE_LOOPS, LIVE_PIECES_PER_LOOP, livePieces } from "@/lib/live-map";

const pieces = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `p${index}`, size: count - index }));

describe("ana ekranın canlı haritası", () => {
  it("her tur ayrı, parçalar turda bir kez ve yalnız büyük parçalardan", () => {
    const loops = livePieces(pieces(179));
    expect(loops).toHaveLength(LIVE_LOOPS);
    const pool = new Set(pieces(179).slice(0, 60).map((piece) => piece.id));
    for (const loop of loops) {
      expect(loop).toHaveLength(LIVE_PIECES_PER_LOOP);
      expect(new Set(loop).size).toBe(loop.length);
      loop.forEach((id) => expect(pool.has(id)).toBe(true));
    }
    expect(loops[0]).not.toEqual(loops[1]);
  });

  it("sıra her açılışta aynı", () => {
    expect(livePieces(pieces(81))).toEqual(livePieces(pieces(81)));
  });

  it("az parçalı haritada turlar haritayı tümüyle doldurmaz", () => {
    const loops = livePieces(pieces(8));
    loops.forEach((loop) => expect(loop.length).toBeLessThan(8));
    expect(loops[0].length).toBeGreaterThan(0);
  });
});
