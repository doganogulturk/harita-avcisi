import { afterEach, describe, expect, it } from "vitest";
import { locationName } from "@/lib/game";
import { applyLocale, LOCALES } from "@/lib/i18n";
import { neighborIds } from "@/lib/neighbors";
import { isPackId, packPlaces, PACK_IDS } from "@/lib/packs";
import { provinces } from "@/lib/turkish-plates";
import { countries } from "@/lib/world-countries";
import { DEMO_PLACES, type DemoMap, demoOptionName, demoScenes } from "@/lib/style-demo";

/** Haritada olan yerler: paketin bölümleri, 81 il ya da dünyanın ülkeleri. */
function placeIds(map: DemoMap): Set<string> {
  if (map === "world") return new Set(countries.map((country) => country.code));
  return new Set(isPackId(map) ? packPlaces(map).map((place) => place.id) : provinces.map((province) => String(province.plate)));
}

describe("soru biçimi demosu", () => {
  afterEach(() => applyLocale("tr"));

  it("Türkiye, dünya ve her paket için sahnesi var", () => {
    expect(Object.keys(DEMO_PLACES).sort()).toEqual(["turkey", "world", ...PACK_IDS].sort());
  });

  it.each(Object.keys(DEMO_PLACES) as DemoMap[])("%s: yerler haritada, şıklarda tek doğru cevap", (map) => {
    const ids = placeIds(map);
    const scenes = demoScenes(map);
    for (const scene of Object.values(scenes)) {
      for (const id of [scene.answer, scene.subject, ...(scene.options ?? []), ...scene.focus].filter(Boolean)) expect(ids.has(id as string), `${map} ${id}`).toBe(true);
      if (scene.options) {
        expect(new Set(scene.options).size).toBe(scene === scenes.complete ? 2 : 4);
        expect(scene.options).toContain(scene.answer);
      }
    }
    // Tamamlamada boş kalan iki parça cevap ve ikinci şıktır; yerine oturmuşlar ikisini içermez.
    const placed = new Set(scenes.complete.steps[0].placed);
    expect(scenes.complete.options?.some((id) => placed.has(id))).toBe(false);
    expect(placed.size).toBeGreaterThan(0);
    expect(neighborIds(map, DEMO_PLACES[map].complete.piece)).toContain(DEMO_PLACES[map].complete.other);
    // Tanıtımda oyuncunun bulduğu yerler: beş ayrı yer, hepsi haritada.
    expect(new Set(DEMO_PLACES[map].quiz).size).toBe(5);
    for (const id of DEMO_PLACES[map].quiz) expect(ids.has(id), `${map} ${id}`).toBe(true);
    const { subject, answer, options } = DEMO_PLACES[map].neighbors;
    const neighbors = new Set(neighborIds(map, subject));
    expect(options.filter((id) => neighbors.has(id))).toEqual([answer]);
    // Dokunma ve komşuluk sahnesi haritayı yakınlaştırabilsin diye yerlerin komşusu var.
    expect(neighborIds(map, DEMO_PLACES[map].tap).length).toBeGreaterThan(0);
  });

  it("şıkların adları her dilde kısa (dar telefonda iki sütuna sığar)", () => {
    for (const locale of LOCALES) {
      applyLocale(locale);
      for (const [map, places] of Object.entries(DEMO_PLACES) as [DemoMap, (typeof DEMO_PLACES)[DemoMap]][]) {
        for (const id of [...places.choose.options, ...places.neighbors.options, ...(demoScenes(map).complete.options ?? [])]) {
          const name = demoOptionName(locationName(map, id));
          // Japonca karakter Latin harfinin neredeyse iki katı yer kaplar.
          const width = [...name].reduce((sum, char) => sum + (/[\u3000-\u9fff\uff00-\uffef]/.test(char) ? 1.6 : 1), 0);
          expect(width, `${locale} ${map} ${name}`).toBeLessThanOrEqual(10);
        }
      }
    }
  });
});
