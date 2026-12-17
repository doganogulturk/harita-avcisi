/**
 * Ülke paketi veri dosyalarının (lib/packs/<paket>.ts) satır biçimi. Adlar yerel addan türer: `en` verilmezse yerel ad,
 * `tr` verilmezse İngilizce ad kullanılır (Fransa'nın département'ları üç dilde de aynı yazılır; Japonya'da yerel ad
 * 北海道, İngilizce ve Türkçe Hokkaido). Merkez (eyalet başkenti, préfecture…) aynı kuralla yazılır.
 */
export type PlaceName = { local: string; en?: string; tr?: string };

export type PlaceRow = PlaceName & {
  /** Küçük harfli kimlik; haritada <path data-loc>. */
  id: string;
  /** Kodlar modundaki kod; verilmezse kimliğin büyük harflisi (FR "2A", BR "SP"). */
  code?: string;
  /** Merkez; paketin merkezler modu varsa her satırda. Düz metin üç dilde aynı yazılır. */
  seat?: string | PlaceName;
};
