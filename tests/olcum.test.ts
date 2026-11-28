import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { type PlayChoice } from "@/lib/game";
import { type Bekleyen, kaliciHataMi, KUYRUK_SINIRI, kuyrugaEkle, OTURUM_ZAMAN_ASIMI_MS, oturumSuruyor } from "@/lib/olcum";
import { OLAYLAR, modOzellikleri, turOzellikleri } from "@/lib/olcum-olaylar";

const bekleyen = (n: number): Bekleyen => ({ olay: "tur_basladi", ozellikler: { n }, zaman: "", oturum_id: "o", dil: "tr" });

describe("ölçüm", () => {
  it("olay sözlüğü sunucudaki listeyle aynı", () => {
    const schema = readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8");
    const liste = schema.match(/olay text not null check \(olay in \(([^)]*)\)\)/)?.[1] ?? "";
    expect([...liste.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]).sort()).toEqual([...OLAYLAR].sort());
  });

  it("oturum 30 dakikalık arayla sürer, sonra yenisi açılır", () => {
    const simdi = 1_000_000_000;
    expect(oturumSuruyor(null, simdi)).toBe(false);
    expect(oturumSuruyor({ id: "a", son: simdi - OTURUM_ZAMAN_ASIMI_MS }, simdi)).toBe(true);
    expect(oturumSuruyor({ id: "a", son: simdi - OTURUM_ZAMAN_ASIMI_MS - 1 }, simdi)).toBe(false);
  });

  it("kuyruk sınırı aşılınca en eskiler atılır", () => {
    let kuyruk: Bekleyen[] = [];
    for (let i = 0; i < KUYRUK_SINIRI + 5; i++) kuyruk = kuyrugaEkle(kuyruk, bekleyen(i));
    expect(kuyruk).toHaveLength(KUYRUK_SINIRI);
    expect(kuyruk[0].ozellikler).toEqual({ n: 5 });
  });

  it("sunucunun reddi kalıcı, ağ hatası ve kurulmamış fonksiyon geçici", () => {
    expect(kaliciHataMi({ code: "P0001" })).toBe(true);
    expect(kaliciHataMi({ code: "23514" })).toBe(true);
    expect(kaliciHataMi({ code: "PGRST202" })).toBe(false);
    expect(kaliciHataMi({ code: "" })).toBe(false);
    expect(kaliciHataMi(null)).toBe(false);
  });

  it("turun özellikleri seçimden çıkar", () => {
    const daily: PlayChoice = { kind: "ranked", mode: "world", difficulty: "hard", prompt: "flag", daily: true };
    expect(turOzellikleri(daily)).toEqual({ tur: "gunluk", harita: "dunya", gosterim: "bayrak", bicim: "harita" });
    const practice: PlayChoice = { kind: "practice", mode: "world", difficulty: "hard", continent: "europe", prompt: "capital", choices: true, focusIds: ["DE"] };
    expect(turOzellikleri(practice)).toEqual({ tur: "antrenman", harita: "dunya", gosterim: "baskent", bicim: "sikli", kita: "europe", odak: true });
    const neighbors: PlayChoice = { kind: "ranked", mode: "turkey", difficulty: "normal", prompt: "plate", choices: true, neighbors: true };
    expect(turOzellikleri(neighbors)).toMatchObject({ tur: "oyna", harita: "turkiye", gosterim: "plaka", bicim: "komsuluk" });
    expect(modOzellikleri("turkey", "normal")).toEqual({ harita: "turkiye", gosterim: "ad" });
  });
});
