import { describe, expect, it } from "vitest";
import { isSmallNeighbor, nearestAround, smallNeighborRadius } from "@/lib/map-tap";

describe("haritada dokunma payı", () => {
  it("küçük yer, çok daha büyük komşusundan pay alır; tersi olmaz", () => {
    const big = { width: 40, height: 34 };
    const small = { width: 14, height: 8 };
    expect(isSmallNeighbor(big, small)).toBe(true);
    expect(isSmallNeighbor(small, big)).toBe(false);
  });

  it("benzer boydaki yerler ve yakınlaşınca rahat dokunulanlar pay almaz", () => {
    expect(isSmallNeighbor({ width: 20, height: 20 }, { width: 18, height: 18 })).toBe(false);
    expect(isSmallNeighbor({ width: 200, height: 200 }, { width: 40, height: 40 })).toBe(false);
  });

  it("pay büyük yerin boyuyla ve üst sınırla sınırlı: ortası hep kendisinin", () => {
    expect(smallNeighborRadius({ width: 24, height: 20 })).toBe(3);
    expect(smallNeighborRadius({ width: 400, height: 300 })).toBe(6);
  });

  it("en yakındaki yeri bulur, yarıçapın dışına bakmaz", () => {
    const at = (x: number) => (x >= 5 ? "sağ" : x <= -3 ? "sol" : undefined);
    expect(nearestAround(0, 0, 8, at)).toBe("sol");
    expect(nearestAround(0, 0, 2, at)).toBeUndefined();
  });
});
