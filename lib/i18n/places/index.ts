import type { Locale } from "../index";
import { PLACES_DE } from "./de";
import { PLACES_ES } from "./es";
import { PLACES_FR } from "./fr";
import { PLACES_IT } from "./it";
import { PLACES_JA } from "./ja";
import { PLACES_PT } from "./pt";
import type { LocalePlaces } from "./types";

export type { LocalePlaces };

/** Türkçe ve İngilizce adlar kendi dosyalarında (world-countries.ts, places-en.ts, lib/packs); diğer diller burada. */
export const LOCALE_PLACES: Partial<Record<Locale, LocalePlaces>> = { de: PLACES_DE, fr: PLACES_FR, it: PLACES_IT, es: PLACES_ES, pt: PLACES_PT, ja: PLACES_JA };
