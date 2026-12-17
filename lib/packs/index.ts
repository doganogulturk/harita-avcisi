import { NEIGHBORS as US_NEIGHBORS } from "./us-neighbors";
import { US_STATES } from "./us";

/**
 * Ülke paketleri (docs/ULKELER.md): bir ülkenin birinci kademe bölümleri (eyalet, prefektür, département…) üzerinde aynı
 * oyunlar. Türkiye ilk tasarımdan geldiği için kendi koduyla kalır (oyun modu "turkey"); yeni ülkeler buradan tanımlanır.
 *
 * Her bölümün kimliği küçük harflidir ve haritada <path data-loc> olarak durur. Sunucu da aynı kimliği görür.
 */
export type PackId = "us";

export const PACK_IDS: PackId[] = ["us"];

/** Bir paketin bölümü: kimlik, adı (arayüz dilinde ve yerel), varsa kodu ve merkezi. */
export type PackPlace = { pack: PackId; id: string };

type PlaceData = { id: string; names: { tr: string; en: string }; local: string; code?: string; seat?: string };

export type Pack = {
  id: PackId;
  /** Bayrak dosyası (public/flags/<flag>.svg). */
  flag: string;
  mapUrl: string;
  places: readonly PlaceData[];
  neighbors: Readonly<Record<string, readonly string[]>>;
  /** Kodlar modu var mı (ABD'de eyalet kısaltması). */
  hasCodes: boolean;
  /** Merkezler modu var mı (ABD'de eyalet başkentleri). */
  hasSeats: boolean;
  /** Mod listesinde kodlar satırının görselindeki örnek bölüm (Türkiye'deki "34" plakası gibi). */
  sample: string;
};

export const PACKS: Record<PackId, Pack> = {
  us: {
    id: "us",
    flag: "us",
    mapUrl: "/maps/us.svg",
    places: US_STATES.map((state) => ({ id: state.id, names: { tr: state.tr, en: state.en }, local: state.en, code: state.id.toUpperCase(), seat: state.capital })),
    neighbors: US_NEIGHBORS,
    hasCodes: true,
    hasSeats: true,
    sample: "ca",
  },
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

/** Bölümün arayüz dilindeki adı. Bilinmeyen kimlik büyük harfle döner. */
export function packPlaceName(pack: PackId, id: string, locale: "tr" | "en"): string {
  return placeData(pack, id)?.names[locale] ?? id.toUpperCase();
}

/** Bölümün yerel adı; arayüz dilindeki adla aynıysa undefined (ekranda ikinci kez yazılmasın). */
export function packPlaceLocalName(pack: PackId, id: string, locale: "tr" | "en"): string | undefined {
  const place = placeData(pack, id);
  return place && place.local !== place.names[locale] ? place.local : undefined;
}

export function packPlaceCode(pack: PackId, id: string): string {
  return placeData(pack, id)?.code ?? id.toUpperCase();
}

export function packPlaceSeat(pack: PackId, id: string): string | undefined {
  return placeData(pack, id)?.seat;
}
