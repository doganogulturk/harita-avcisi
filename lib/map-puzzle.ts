import { currentLocale } from "@/lib/i18n";

/** Haritayı tamamla oyunlarının (İller, İlçeler) ortak kuralları. */

/** Yanlış eşleştirmenin süreye eklediği ceza. */
export const MAP_PENALTY_SECONDS = 5;

/** Arayüz dilinin alfabe sırası (Türkçede Ç, Ş, Ü yerlerinde; Japoncada kana sırası). */
export const compareNames = (a: string, b: string) => a.localeCompare(b, currentLocale());

/**
 * Ad aramasında karşılaştırılan biçim: küçük harf, aksansız, noktasız ı ve İ'siz. Böylece Almanca klavyede "istanbul"
 * İstanbul'u, Türkçe klavyede "ile" Ille-et-Vilaine'i, "sao" São Paulo'yu bulur.
 */
export function searchKey(text: string): string {
  return text
    .toLocaleLowerCase("tr")
    .replaceAll("ı", "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Turun yıldızı için puan: hatasız tur tam puan; her hata bir eksik. RoundCelebration'daki oranla yıldıza çevrilir
 * (kusursuz 3, %70 2, %40 1).
 */
export function mapPuzzleScore(total: number, mistakes: number) {
  return Math.max(0, total - mistakes);
}
