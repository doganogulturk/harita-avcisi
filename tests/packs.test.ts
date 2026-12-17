import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BOARDS, boardIdFor, choiceForBoard, isSameLocation, normalizeLocationId, packChoice } from "@/lib/game";
import { detectHomeCountry, isHomeCountry } from "@/lib/home-country";
import { neighborIds, neighborPool } from "@/lib/neighbors";
import { PACK_IDS, PACKS, packPlaceCode, packPlaceLocalName, packPlaceName, packPlaces, packPlaceSeat } from "@/lib/packs";
import { NEIGHBORS_SOURCE_HASH } from "@/lib/packs/us-neighbors";

describe("ülke paketleri", () => {
  for (const pack of PACK_IDS) {
    describe(pack, () => {
      const svg = readFileSync(`public${PACKS[pack].mapUrl}`, "utf8");
      const mapIds = [...svg.matchAll(/data-loc="([^"]+)"/g)].map(([, id]) => id);

      it("haritadaki bölümler paketin bölümleriyle birebir aynı", () => {
        expect([...mapIds].sort()).toEqual(packPlaces(pack).map((place) => place.id).sort());
        expect(new Set(mapIds).size).toBe(mapIds.length);
      });

      it("her bölümün iki dilde adı, kodu ve kimlik deseni var", () => {
        for (const place of PACKS[pack].places) {
          expect(place.id).toMatch(/^[a-z]{2}$/);
          expect(place.names.tr.trim()).not.toBe("");
          expect(place.names.en.trim()).not.toBe("");
          if (PACKS[pack].hasCodes) expect(place.code).toMatch(/^[A-Z]{2}$/);
          if (PACKS[pack].hasSeats) expect(place.seat?.trim()).toBeTruthy();
        }
      });

      it("komşuluk simetrik ve tablo haritayla güncel", () => {
        for (const { id } of packPlaces(pack)) {
          for (const other of neighborIds(pack, id)) expect(neighborIds(pack, other)).toContain(id);
          expect(neighborIds(pack, id)).not.toContain(id);
        }
        expect(createHash("sha256").update(svg).digest("hex").slice(0, 16)).toBe(NEIGHBORS_SOURCE_HASH);
      });

      it("sıralamalar tur seçimine ve geri çevrilir", () => {
        for (const board of BOARDS.filter((candidate) => candidate.mode === pack)) expect(boardIdFor(choiceForBoard(board))).toBe(board.id);
      });
    });
  }

  it("ABD: 50 eyalet, DC sorulmaz, adalar komşuluk sorusunda yok", () => {
    expect(packPlaces("us")).toHaveLength(50);
    expect(packPlaces("us").some((place) => place.id === "dc")).toBe(false);
    expect(neighborIds("us", "ak")).toEqual([]);
    expect(neighborIds("us", "hi")).toEqual([]);
    expect(neighborPool("us", packPlaces("us"))).toHaveLength(48);
    // Four Corners: tek noktada değen eyaletler komşu sayılmaz.
    expect(neighborIds("us", "az")).not.toContain("co");
    expect(neighborIds("us", "ut")).not.toContain("nm");
    expect(neighborIds("us", "tn")).toHaveLength(8);
    expect(neighborIds("us", "mo")).toHaveLength(8);
    expect(neighborIds("us", "me")).toEqual(["nh"]);
  });

  it("ABD: adlar, kısaltma ve başkent", () => {
    expect(packPlaceName("us", "pa", "tr")).toBe("Pensilvanya");
    expect(packPlaceName("us", "pa", "en")).toBe("Pennsylvania");
    expect(packPlaceLocalName("us", "pa", "tr")).toBe("Pennsylvania");
    expect(packPlaceLocalName("us", "pa", "en")).toBeUndefined();
    expect(packPlaceCode("us", "ny")).toBe("NY");
    expect(packPlaceSeat("us", "ny")).toBe("Albany");
    expect(isSameLocation("us", "ny", normalizeLocationId("us", "ny"))).toBe(true);
  });

  it("paket turu: kod ve başkent soru tipi", () => {
    expect(packChoice("ranked", "us", "name")).toEqual({ kind: "ranked", mode: "us", difficulty: "normal" });
    expect(boardIdFor(packChoice("practice", "us", "code"))).toBe("us-codes");
    expect(boardIdFor(packChoice("ranked", "us", "capital"))).toBe("us-capitals");
  });
});

describe("ev ülkesi", () => {
  it("cihazın ilk bölgesinden", () => {
    expect(detectHomeCountry(["en-US", "tr-TR"], false)).toBe("us");
    expect(detectHomeCountry(["de-TR"], false)).toBe("turkey");
    expect(detectHomeCountry(["en-GB"], false)).toBe("none");
    expect(detectHomeCountry(["ja-JP", "en-US"], false)).toBe("none");
  });

  it("bölge yoksa dilden; eski oyuncu Türkiye'de kalır", () => {
    expect(detectHomeCountry(["tr"], false)).toBe("turkey");
    expect(detectHomeCountry(["en"], false)).toBe("none");
    expect(detectHomeCountry(["en-US"], true)).toBe("turkey");
  });

  it("geçerli değerler", () => {
    expect(["turkey", "us", "none"].every(isHomeCountry)).toBe(true);
    expect(isHomeCountry("world")).toBe(false);
    expect(isHomeCountry(null)).toBe(false);
  });
});
