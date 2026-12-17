import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BOARDS, boardIdFor, choiceForBoard, isSameLocation, normalizeLocationId, packChoice } from "@/lib/game";
import { detectHomeCountry, isHomeCountry } from "@/lib/home-country";
import { neighborIds, neighborPool } from "@/lib/neighbors";
import { PACK_IDS, PACKS, packPlaceCode, packPlaceLocalName, packPlaceName, packPlaces, packPlaceSeat } from "@/lib/packs";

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
          // Sunucudaki desenle aynı (finish_round): küçük harf ya da rakam, 1–3 karakter.
          expect(place.id).toMatch(/^[a-z0-9]{1,3}$/);
          for (const name of Object.values(place.names)) expect(name.trim()).not.toBe("");
          if (PACKS[pack].hasCodes) expect(place.code).toMatch(/^[A-Z0-9]{1,3}$/);
          else expect(place.code).toBeUndefined();
          if (PACKS[pack].hasSeats) for (const name of Object.values(place.seat ?? {})) expect(name.trim()).not.toBe("");
          else expect(place.seat).toBeUndefined();
        }
      });

      it("kodlar ve adlar paket içinde tekil", () => {
        const codes = PACKS[pack].places.map((place) => place.code).filter(Boolean);
        expect(new Set(codes).size).toBe(codes.length);
        for (const locale of ["tr", "en"] as const) {
          const names = PACKS[pack].places.map((place) => place.names[locale]);
          expect(new Set(names).size).toBe(names.length);
        }
      });

      it("komşuluk simetrik ve tablo haritayla güncel", async () => {
        const { NEIGHBORS_SOURCE_HASH } = await import(`../lib/packs/${pack}-neighbors.ts`);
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
    expect(packPlaceSeat("us", "ny", "tr")).toBe("Albany");
    expect(isSameLocation("us", "ny", normalizeLocationId("us", "ny"))).toBe(true);
  });

  it("yedi yeni ülke: bölüm sayıları, adalar ve kodlar", () => {
    const counts = { fr: 96, de: 16, it: 110, es: 50, mx: 32, jp: 47, br: 27 } as const;
    for (const [pack, count] of Object.entries(counts)) expect(packPlaces(pack as keyof typeof counts)).toHaveLength(count);
    // Kara komşusu olmayanlar komşuluk sorusunda sorulmaz.
    expect(neighborIds("es", "pm")).toEqual([]);
    expect(neighborPool("es", packPlaces("es"))).toHaveLength(47);
    expect(neighborPool("jp", packPlaces("jp"))).toHaveLength(45);
    expect(neighborIds("fr", "75")).toEqual(["92", "93", "94"]);
    expect(neighborIds("fr", "2a")).toEqual(["2b"]);
    expect(neighborIds("de", "be")).toEqual(["bb"]);
    expect(neighborIds("jp", "13")).toEqual(["11", "12", "14", "19"]);
    expect(neighborIds("mx", "cmx")).toEqual(["mex", "mor"]);
    expect(packPlaceCode("fr", "2a")).toBe("2A");
    expect(packPlaceCode("it", "rm")).toBe("RM");
    expect(packPlaceCode("br", "sp")).toBe("SP");
    // Sardinya'nın 2026 birimleri (ISTAT).
    expect(packPlaceName("it", "ot", "tr")).toBe("Gallura Nord-Est Sardegna");
    expect(packPlaceName("it", "ci", "tr")).toBe("Sulcis Iglesiente");
  });

  it("yeni ülkeler: arayüz dilinde ad, yerel ad ve merkez", () => {
    expect(packPlaceName("de", "by", "tr")).toBe("Bavyera");
    expect(packPlaceName("de", "by", "en")).toBe("Bavaria");
    expect(packPlaceLocalName("de", "by", "tr")).toBe("Bayern");
    expect(packPlaceSeat("de", "by", "tr")).toBe("Münih");
    expect(packPlaceSeat("de", "by", "en")).toBe("Munich");
    expect(packPlaceName("jp", "01", "tr")).toBe("Hokkaido");
    expect(packPlaceLocalName("jp", "01", "en")).toBe("北海道");
    expect(packPlaceSeat("jp", "13", "en")).toBe("Shinjuku");
    expect(packPlaceSeat("fr", "13", "tr")).toBe("Marsilya");
    expect(packPlaceSeat("fr", "13", "en")).toBe("Marseille");
    expect(packPlaceLocalName("fr", "13", "tr")).toBeUndefined();
    expect(packPlaceName("it", "fi", "tr")).toBe("Floransa");
    expect(packPlaceName("it", "fi", "en")).toBe("Florence");
    expect(packPlaceName("mx", "cmx", "tr")).toBe("Meksiko");
    expect(packPlaceSeat("it", "rm", "tr")).toBeUndefined();
    expect(packPlaceSeat("es", "m", "tr")).toBeUndefined();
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
    expect(detectHomeCountry(["ja-JP", "en-US"], false)).toBe("jp");
    expect(detectHomeCountry(["de-AT"], false)).toBe("none");
    expect(detectHomeCountry(["es-MX"], false)).toBe("mx");
    expect(detectHomeCountry(["pt-BR"], false)).toBe("br");
  });

  it("bölge yoksa dilden; eski oyuncu Türkiye'de kalır", () => {
    expect(detectHomeCountry(["tr"], false)).toBe("turkey");
    expect(detectHomeCountry(["en"], false)).toBe("none");
    expect(detectHomeCountry(["ja"], false)).toBe("jp");
    expect(detectHomeCountry(["es"], false)).toBe("none");
    expect(detectHomeCountry(["en-US"], true)).toBe("turkey");
  });

  it("geçerli değerler", () => {
    expect(["turkey", "none", ...PACK_IDS].every(isHomeCountry)).toBe(true);
    expect(isHomeCountry("world")).toBe(false);
    expect(isHomeCountry(null)).toBe(false);
  });
});
