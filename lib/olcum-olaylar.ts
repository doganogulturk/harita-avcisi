import { type PackId } from "@/lib/packs";
import { type BoardVariant, type GameMode, type PlayChoice } from "@/lib/game";

/**
 * Ölçüm olaylarının sözlüğü (docs/OLCUM.md). Sunucu aynı listeyi `olaylar.olay` sütununda denetler
 * (supabase/schema.sql); tests/olcum.test.ts ikisinin aynı kaldığını denetler. Olaylar yalnızca buradaki alanları
 * taşır: ad, düello/oda kodu, cevaplanan yerler ya da serbest metin gönderilmez.
 */
export const OLAYLAR = [
  "uygulama_acildi",
  "tur_basladi",
  "tur_bitti",
  "tur_birakildi",
  "bulmaca_basladi",
  "bulmaca_bitti",
  "duello_kuruldu",
  "duello_katildi",
  "duello_bitti",
  "oda_kuruldu",
  "oda_katildi",
  "paylasildi",
  "giris_yapildi",
] as const;

export type Olay = (typeof OLAYLAR)[number];

/** Ülke paketlerinde haritanın adı paketin kimliğidir ("us"). */
export type Harita = "turkiye" | "dunya" | PackId;
export type Gosterim = "ad" | "plaka" | "bayrak" | "baskent" | "kod";
export type GirisDurumu = "girissiz" | "misafir" | "hesap";
export type BulmacaTuru = "iller" | "ulkeler" | "ilceler" | "eyaletler";
export type PaylasimYeri = "sonuc" | "gunluk" | "duello" | "oda";

export type TurOzellikleri = {
  tur: "oyna" | "antrenman" | "gunluk";
  harita: Harita;
  gosterim: Gosterim;
  bicim: "harita" | "sikli" | "komsuluk";
  kita?: string;
  /** Antrenmanda "Bunları çalış": havuz oyuncunun zayıf yerleriyle sınırlı. */
  odak?: boolean;
};

/** Haritayı tamamla: hangi oyun, hangi küme (bölge, kıta ya da "all"), ilçelerde ilin plakası. */
export type BulmacaOzellikleri = { tur: BulmacaTuru; kume?: string; il?: number };

type ModOzellikleri = { harita: Harita; gosterim: Gosterim };

export type OlayOzellikleri = {
  uygulama_acildi: { giris: GirisDurumu; ilk_acilis: boolean };
  tur_basladi: TurOzellikleri;
  tur_bitti: TurOzellikleri & { dogru: number; soru: number; sure_ms: number; sure_doldu: boolean };
  tur_birakildi: TurOzellikleri & { soru: number };
  bulmaca_basladi: BulmacaOzellikleri;
  bulmaca_bitti: BulmacaOzellikleri & { sure_ms: number; hata: number };
  duello_kuruldu: ModOzellikleri & { kural: string };
  duello_katildi: Partial<ModOzellikleri>;
  duello_bitti: Partial<ModOzellikleri> & { sonuc: "kazandi" | "kaybetti" | "berabere" };
  oda_kuruldu: ModOzellikleri & { tur_sayisi: number };
  oda_katildi: Partial<ModOzellikleri>;
  paylasildi: { nereden: PaylasimYeri; yol: "menu" | "kopya" };
  giris_yapildi: { yontem: "google" | "apple" | "misafir" | "diger" };
};

export const haritaAdi = (mode: GameMode): Harita => (mode === "turkey" ? "turkiye" : mode === "world" ? "dunya" : mode);

/** Düello ve odadaki `variant` (bayrak, başkent, plaka ya da adla sorulan tür) ölçümdeki gösterime. */
export function varyantGosterimi(variant: BoardVariant): Gosterim {
  if (variant === "flags") return "bayrak";
  if (variant === "capitals") return "baskent";
  if (variant === "plates") return "plaka";
  if (variant === "codes") return "kod";
  return "ad";
}

export function modOzellikleri(mode: GameMode, variant: BoardVariant): ModOzellikleri {
  return { harita: haritaAdi(mode), gosterim: varyantGosterimi(variant) };
}

/** Ana sayfadaki bir turun (Oyna, Antrenman, günün meydan okuması) ölçüm özellikleri. */
export function turOzellikleri(choice: PlayChoice): TurOzellikleri {
  const gosterim: Gosterim =
    choice.prompt === "plate"
      ? "plaka"
      : choice.prompt === "code"
        ? "kod"
        : choice.prompt === "flag"
          ? "bayrak"
          : choice.prompt === "capital"
            ? "baskent"
            : "ad";
  const ozellikler: TurOzellikleri = {
    tur: choice.daily ? "gunluk" : choice.kind === "practice" ? "antrenman" : "oyna",
    harita: haritaAdi(choice.mode),
    gosterim,
    bicim: choice.neighbors ? "komsuluk" : choice.choices ? "sikli" : "harita",
  };
  if (choice.continent) ozellikler.kita = choice.continent;
  if (choice.focusIds?.length) ozellikler.odak = true;
  return ozellikler;
}
