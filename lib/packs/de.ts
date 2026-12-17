import type { PlaceRow } from "./types";

/**
 * Almanya paketi: 16 eyalet (Land). Kimlik ISO 3166-2 kodudur ("by"). Merkez eyalet başkentidir (Landeshauptstadt;
 * Berlin, Hamburg ve Bremen şehir devletleri, başkentleri kendileri). Yerel ad Almanca; İngilizce ve Türkçe Vikipedi'deki
 * yazılış (Bavaria/Bavyera, Lower Saxony/Aşağı Saksonya). Harita: public/maps/de.svg (Natural Earth).
 */
export const DE_PLACES: PlaceRow[] = [
  { id: "bw", local: "Baden-Württemberg", seat: "Stuttgart" },
  { id: "by", local: "Bayern", en: "Bavaria", tr: "Bavyera", seat: { local: "München", en: "Munich", tr: "Münih" } },
  { id: "be", local: "Berlin", seat: "Berlin" },
  { id: "bb", local: "Brandenburg", seat: "Potsdam" },
  { id: "hb", local: "Bremen", seat: "Bremen" },
  { id: "hh", local: "Hamburg", seat: "Hamburg" },
  { id: "he", local: "Hessen", en: "Hesse", tr: "Hessen", seat: "Wiesbaden" },
  { id: "mv", local: "Mecklenburg-Vorpommern", en: "Mecklenburg-Western Pomerania", tr: "Mecklenburg-Vorpommern", seat: "Schwerin" },
  { id: "ni", local: "Niedersachsen", en: "Lower Saxony", tr: "Aşağı Saksonya", seat: { local: "Hannover", en: "Hanover", tr: "Hannover" } },
  { id: "nw", local: "Nordrhein-Westfalen", en: "North Rhine-Westphalia", tr: "Kuzey Ren-Vestfalya", seat: "Düsseldorf" },
  { id: "rp", local: "Rheinland-Pfalz", en: "Rhineland-Palatinate", tr: "Rheinland-Pfalz", seat: "Mainz" },
  { id: "sl", local: "Saarland", seat: "Saarbrücken" },
  { id: "sn", local: "Sachsen", en: "Saxony", tr: "Saksonya", seat: "Dresden" },
  { id: "st", local: "Sachsen-Anhalt", en: "Saxony-Anhalt", tr: "Saksonya-Anhalt", seat: "Magdeburg" },
  { id: "sh", local: "Schleswig-Holstein", seat: "Kiel" },
  { id: "th", local: "Thüringen", en: "Thuringia", tr: "Thüringen", seat: "Erfurt" },
];
