import { currentLocale } from "@/lib/i18n";
import { LOCALE_PLACES } from "@/lib/i18n/places";
import { provinces } from "@/lib/turkish-plates";

const CITY_BY_PLATE = new Map(provinces.map((province) => [province.plate, province.city]));

/**
 * İlin arayüz dilindeki adı. İl adları özel isim olduğu için Türkçe yazılır (İstanbul, Muğla); yalnız Japoncada
 * katakanadır (イスタンブール県), Latin harfleri Japon oyuncuya yabancı durur. İlçeler her dilde Türkçe kalır.
 */
export function provinceCity(plate: number): string {
  const city = CITY_BY_PLATE.get(plate) ?? String(plate);
  return LOCALE_PLACES[currentLocale()]?.provinces[plate] ?? city;
}
