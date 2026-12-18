import { BR_PLACES } from "./br";
import { NEIGHBORS as BR_NEIGHBORS } from "./br-neighbors";
import { DE_PLACES } from "./de";
import { NEIGHBORS as DE_NEIGHBORS } from "./de-neighbors";
import { ES_PLACES } from "./es";
import { NEIGHBORS as ES_NEIGHBORS } from "./es-neighbors";
import { FR_PLACES } from "./fr";
import { NEIGHBORS as FR_NEIGHBORS } from "./fr-neighbors";
import { IT_PLACES } from "./it";
import { NEIGHBORS as IT_NEIGHBORS } from "./it-neighbors";
import { JP_PLACES } from "./jp";
import { NEIGHBORS as JP_NEIGHBORS } from "./jp-neighbors";
import { MX_PLACES } from "./mx";
import { NEIGHBORS as MX_NEIGHBORS } from "./mx-neighbors";
import type { PlaceName, PlaceRow } from "./types";
import { US_STATES } from "./us";
import { NEIGHBORS as US_NEIGHBORS } from "./us-neighbors";
import type { Locale } from "@/lib/i18n";
import { LOCALE_PLACES } from "@/lib/i18n/places";

/**
 * Ülke paketleri (docs/ULKELER.md): bir ülkenin birinci kademe bölümleri (eyalet, prefektür, département…) üzerinde aynı
 * oyunlar. Türkiye ilk tasarımdan geldiği için kendi koduyla kalır (oyun modu "turkey"); yeni ülkeler buradan tanımlanır.
 *
 * Her bölümün kimliği küçük harflidir ve haritada <path data-loc> olarak durur. Sunucu da aynı kimliği görür.
 */
export type PackId = "us" | "fr" | "de" | "it" | "es" | "mx" | "jp" | "br";

/** Ülke seçicideki sıra. */
export const PACK_IDS: PackId[] = ["us", "de", "fr", "it", "es", "mx", "br", "jp"];

/** Paketin dili: o dilin arayüzünde bölümler yerel adıyla yazılır. */
export const PACK_LANGUAGE: Record<PackId, Locale> = { us: "en", fr: "fr", de: "de", it: "it", es: "es", mx: "es", jp: "ja", br: "pt" };

/** Bir paketin bölümü: kimlik, adı (arayüz dilinde ve yerel), varsa kodu ve merkezi. */
export type PackPlace = { pack: PackId; id: string };

type Names = { tr: string; en: string; local: string };
type PlaceData = { id: string; names: Names; code?: string; seat?: Names };

export type Pack = {
  id: PackId;
  /** Bayrak dosyası (public/flags/<flag>.svg). */
  flag: string;
  mapUrl: string;
  places: readonly PlaceData[];
  neighbors: Readonly<Record<string, readonly string[]>>;
  /** Kodlar modu var mı (ABD'de eyalet kısaltması, Fransa'da département numarası). */
  hasCodes: boolean;
  /** Merkezler modu var mı (ABD'de eyalet başkentleri, Fransa'da préfecture'ler). */
  hasSeats: boolean;
  /** Mod listesinde kodlar satırının görselindeki örnek bölüm (Türkiye'deki "34" plakası gibi). */
  sample: string;
};

function names(name: PlaceName): Names {
  const en = name.en ?? name.local;
  return { local: name.local, en, tr: name.tr ?? en };
}

function pack(id: PackId, rows: PlaceRow[], neighbors: Pack["neighbors"], options: { codes: boolean; seats: boolean; sample: string }): Pack {
  return {
    id,
    flag: id,
    mapUrl: `/maps/${id}.svg`,
    places: rows.map((row) => ({
      id: row.id,
      names: names(row),
      code: options.codes ? (row.code ?? row.id.toUpperCase()) : undefined,
      seat: options.seats && row.seat ? names(typeof row.seat === "string" ? { local: row.seat } : row.seat) : undefined,
    })),
    neighbors,
    hasCodes: options.codes,
    hasSeats: options.seats,
    sample: options.sample,
  };
}

const US_ROWS: PlaceRow[] = US_STATES.map((state) => ({ id: state.id, local: state.en, tr: state.tr, seat: state.capital }));

export const PACKS: Record<PackId, Pack> = {
  us: pack("us", US_ROWS, US_NEIGHBORS, { codes: true, seats: true, sample: "ca" }),
  fr: pack("fr", FR_PLACES, FR_NEIGHBORS, { codes: true, seats: true, sample: "75" }),
  de: pack("de", DE_PLACES, DE_NEIGHBORS, { codes: false, seats: true, sample: "by" }),
  it: pack("it", IT_PLACES, IT_NEIGHBORS, { codes: true, seats: false, sample: "mi" }),
  es: pack("es", ES_PLACES, ES_NEIGHBORS, { codes: false, seats: false, sample: "m" }),
  mx: pack("mx", MX_PLACES, MX_NEIGHBORS, { codes: false, seats: true, sample: "jal" }),
  jp: pack("jp", JP_PLACES, JP_NEIGHBORS, { codes: false, seats: true, sample: "13" }),
  br: pack("br", BR_PLACES, BR_NEIGHBORS, { codes: true, seats: true, sample: "sp" }),
};

export function isPackId(value: unknown): value is PackId {
  return typeof value === "string" && (PACK_IDS as string[]).includes(value);
}

const BY_ID = new Map(PACK_IDS.flatMap((pack) => PACKS[pack].places.map((place) => [`${pack}:${place.id}`, place] as const)));

function placeData(pack: PackId, id: string): PlaceData | undefined {
  return BY_ID.get(`${pack}:${id}`);
}

/** Paketin bütün bölümleri, soru olarak. */
export function packPlaces(pack: PackId): PackPlace[] {
  return PACKS[pack].places.map((place) => ({ pack, id: place.id }));
}

/**
 * Adın arayüz dilindeki hali. Türkçe ve İngilizce satırın kendisinde; diğer dillerde lib/i18n/places'teki üretilmiş
 * tablodan, yoksa paket o dildeyse yerel ad (Almanca arayüzde Bayern), değilse İngilizce ad.
 */
function localized(pack: PackId, kind: "names" | "seats", id: string, names: Names, locale: Locale): string {
  if (locale === "tr" || locale === "en") return names[locale];
  return LOCALE_PLACES[locale]?.packs[pack]?.[kind]?.[id] ?? (PACK_LANGUAGE[pack] === locale ? names.local : names.en);
}

/** Bölümün arayüz dilindeki adı. Bilinmeyen kimlik büyük harfle döner. */
export function packPlaceName(pack: PackId, id: string, locale: Locale): string {
  const place = placeData(pack, id);
  return place ? localized(pack, "names", id, place.names, locale) : id.toUpperCase();
}

/** Bölümün yerel adı; arayüz dilindeki adla aynıysa undefined (ekranda ikinci kez yazılmasın). */
export function packPlaceLocalName(pack: PackId, id: string, locale: Locale): string | undefined {
  const place = placeData(pack, id);
  return place && place.names.local !== localized(pack, "names", id, place.names, locale) ? place.names.local : undefined;
}

export function packPlaceCode(pack: PackId, id: string): string {
  return placeData(pack, id)?.code ?? id.toUpperCase();
}

/** Bölümün merkezi arayüz dilinde (Münih / Munich); paketin merkezler modu yoksa undefined. */
export function packPlaceSeat(pack: PackId, id: string, locale: Locale): string | undefined {
  const seat = placeData(pack, id)?.seat;
  return seat && localized(pack, "seats", id, seat, locale);
}
