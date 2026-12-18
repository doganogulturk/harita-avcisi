import { afterEach, describe, expect, it } from "vitest";
import { DISTRICTS } from "@/lib/districts-data";
import { applyLocale } from "@/lib/i18n";
import { PACK_IDS } from "@/lib/packs";
import { countryPuzzleRows, DISTRICT_TOTAL, worldPuzzleRows } from "@/lib/puzzle-rows";

describe("Haritayı tamamla listesi", () => {
  afterEach(() => applyLocale("tr"));

  it("ilçe sayısı veriyle aynı", () => {
    expect(DISTRICT_TOTAL).toBe(Object.values(DISTRICTS).reduce((sum, list) => sum + list.length, 0));
  });

  it("Türkiye'de İller ve İlçeler, paketlerde bölümler, Dünya'da Ülkeler", () => {
    expect(countryPuzzleRows("turkey").map((row) => [row.href, row.subtitle])).toEqual([
      ["/iller", "81 il"],
      ["/ilceler", "973 ilçe"],
    ]);
    for (const pack of PACK_IDS) expect(countryPuzzleRows(pack).map((row) => row.href)).toEqual([`/bolgeler?ulke=${pack}`]);
    expect(countryPuzzleRows("us")[0]).toMatchObject({ title: "Eyaletler", subtitle: "50 eyalet" });
    expect(worldPuzzleRows()).toEqual([{ id: "countries", href: "/ulkeler", title: "Ülkeler", subtitle: "179 ülke" }]);
    applyLocale("en");
    expect(countryPuzzleRows("turkey")[1].title).toBe("Districts");
  });
});
