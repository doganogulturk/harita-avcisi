import type { PackId } from "@/lib/packs";

/**
 * Ülke paketlerinin metinleri (docs/ULKELER.md) her pakette aynı kalıptadır; değişen yalnızca bölümün adı (eyalet,
 * département, il…), kodun adı (kısaltma, numara) ve merkezin adı (başkent, préfecture). Kalıplar burada, kelimeler
 * tr.ts ve en.ts'te. Türkçede ekler ünlü uyumuna göre değiştiği için her kelimenin gereken halleri ayrıca yazılır.
 */

/** Türkçe bölüm adı ve halleri: eyalet / eyaletin / eyaleti / eyaletini / eyalete. */
export type TrNoun = { noun: string; plural: string; genitive: string; accusative: string; possessiveAccusative: string; dative: string };
/** Türkçe kod ya da merkez adı: kısaltma / kısaltması / Kısaltmalar. */
export type TrWord = { word: string; possessive: string; plural: string };

export type PackTextForms = {
  /** Ülkenin adı (Oyna'daki ülke seçici, Haritayı tamamla başlığı). */
  country: string;
  /** Harita için ekran okuyucu etiketi. */
  mapLabel: string;
};

function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase("tr") + text.slice(1);
}

export function trPackText(forms: PackTextForms & { place: TrNoun; code?: TrWord; seat?: TrWord }) {
  const { place } = forms;
  const code = forms.code ?? { word: "kod", possessive: "kodu", plural: "Kodlar" };
  const seat = forms.seat ?? { word: "merkez", possessive: "merkezi", plural: "Merkezler" };
  return {
    country: forms.country,
    mapLabel: forms.mapLabel,
    /** Bölümün adı, tekil: düello ve oda etiketi ("ABD · Eyalet"). */
    place: capitalize(place.noun),
    /** Kodun ve merkezin adı: tur etiketi ("ABD · Kısaltma", "Fransa · Merkez"). */
    code: capitalize(code.word),
    seat: capitalize(seat.word),
    tiles: { name: capitalize(place.plural), code: code.plural, capital: seat.plural },
    tileCounts: {
      name: (count: number) => `${count} ${place.noun}`,
      code: (count: number) => `${count} ${code.word}`,
      capital: (count: number) => `${count} ${seat.word}`,
    },
    notes: {
      name: `${capitalize(place.genitive)} adı gelir, haritada yerini bul`,
      code: `${capitalize(code.word)} gelir, o ${place.accusative} bul`,
      capital: `${capitalize(seat.word)} gelir, ${place.possessiveAccusative} bul`,
    },
    marked: {
      name: `Bu hangi ${place.noun}?`,
      code: `Bu ${place.genitive} ${code.possessive} hangisi?`,
      capital: `Bu ${place.genitive} ${seat.possessive} hangisi?`,
    },
    codeQuestion: `Bu ${code.word} hangi ${place.genitive}?`,
    capitalBefore: `${capitalize(seat.possessive)} `,
    capitalAfter: ` olan ${place.noun} hangisi?`,
    neighborBadge: `Komşu ${place.noun}`,
    neighborQuestion: {
      name: { before: "", after: " ile komşu olan hangisi?" },
      code: { before: "", after: ` ile komşu ${place.genitive} ${code.possessive} hangisi?` },
      capital: { before: "", after: ` ile komşu ${place.genitive} ${seat.possessive} hangisi?` },
    },
    neighborQuestionNot: {
      name: "{subject} ile komşu *olmayan* hangisi?",
      code: `{subject} ile komşu *olmayan* ${place.genitive} ${code.possessive} hangisi?`,
      capital: `{subject} ile komşu *olmayan* ${place.genitive} ${seat.possessive} hangisi?`,
    },
    pool: (count: number) => `${count} ${place.genitive} tamamından sorulur.`,
    /** Haritayı tamamla (/bolgeler). */
    puzzle: {
      title: capitalize(place.plural),
      count: (count: number) => `${count} ${place.noun}`,
      hint: `Haritadan bir ${place.dative}, sonra aşağıdan adına dokun. Önce adı seçmek de olur.`,
      whichName: `Seçtiğin ${place.noun} hangisi?`,
      whereIs: (name: string) => `${name} nerede? Haritada dokun.`,
      remaining: (count: number) => `${count} ${place.noun} kaldı`,
      placed: `Yerleşen ${place.noun}`,
      searchName: `${capitalize(place.noun)} ara`,
      back: "Ana menüye dön",
      other: "Ana menü",
    },
  };
}

export type PackText = ReturnType<typeof trPackText>;

/** İngilizce bölüm adı: state / states. */
export type EnNoun = { noun: string; plural: string };
/** İngilizce kod ya da merkez adı: "an abbreviation" / Abbreviations. */
export type EnWord = { word: string; article: "a" | "an"; plural: string };

export function enPackText(forms: PackTextForms & { place: EnNoun; code?: EnWord; seat?: EnWord }): PackText {
  const { place } = forms;
  const code = forms.code ?? { word: "code", article: "a", plural: "Codes" };
  const seat = forms.seat ?? { word: "capital", article: "a", plural: "Capitals" };
  const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  const count = (noun: EnNoun | { noun: string; plural: string }) => (value: number) => `${value} ${value === 1 ? noun.noun : noun.plural}`;
  const codeNoun = { noun: code.word, plural: code.plural.toLowerCase() };
  const seatNoun = { noun: seat.word, plural: seat.plural.toLowerCase() };
  return {
    country: forms.country,
    mapLabel: forms.mapLabel,
    place: capitalize(place.noun),
    code: code.plural,
    seat: seat.plural,
    tiles: { name: capitalize(place.plural), code: code.plural, capital: seat.plural },
    tileCounts: { name: count(place), code: count(codeNoun), capital: count(seatNoun) },
    notes: {
      name: `A ${place.noun} name appears, find it on the map`,
      code: `${capitalize(code.article)} ${code.word} appears, find that ${place.noun}`,
      capital: `${capitalize(seat.article)} ${seat.word} appears, find its ${place.noun}`,
    },
    marked: {
      name: `Which ${place.noun} is this?`,
      code: `What is this ${place.noun}'s ${code.word}?`,
      capital: `What is this ${place.noun}'s ${seat.word}?`,
    },
    codeQuestion: `Which ${place.noun} has this ${code.word}?`,
    capitalBefore: `Which ${place.noun} has `,
    capitalAfter: ` as its ${seat.word}?`,
    neighborBadge: `Neighbouring ${place.noun}`,
    neighborQuestion: {
      name: { before: "Which one borders ", after: "?" },
      code: { before: `Which ${place.noun}'s ${code.word} borders `, after: "?" },
      capital: { before: `Which ${place.noun}'s ${seat.word} borders `, after: "?" },
    },
    neighborQuestionNot: {
      name: "Which one does *not* border {subject}?",
      code: `Which ${place.noun}'s ${code.word} does *not* border {subject}?`,
      capital: `Which ${place.noun}'s ${seat.word} does *not* border {subject}?`,
    },
    pool: (value: number) => `Questions come from all ${value} ${place.plural}.`,
    puzzle: {
      title: capitalize(place.plural),
      count: count(place),
      hint: `Tap a ${place.noun} on the map, then its name below. Picking the name first works too.`,
      whichName: `Which ${place.noun} did you pick?`,
      whereIs: (name: string) => `Where is ${name}? Tap it on the map.`,
      remaining: (value: number) => `${value} ${value === 1 ? place.noun : place.plural} left`,
      placed: `${capitalize(place.plural)} placed`,
      searchName: `Search ${place.plural}`,
      back: "Back to the main menu",
      other: "Main menu",
    },
  };
}

/** Oyna'daki mod karolarının adları, paket başına üç sıralama (ad, kod, merkez) için. */
export function packTiles(texts: Record<PackId, PackText>) {
  const entries = Object.entries(texts) as [PackId, PackText][];
  return {
    tiles: Object.fromEntries(entries.flatMap(([id, text]) => [[id, text.tiles.name], [`${id}-codes`, text.tiles.code], [`${id}-capitals`, text.tiles.capital]])) as Record<
      PackId | `${PackId}-codes` | `${PackId}-capitals`,
      string
    >,
    tileCounts: Object.fromEntries(
      entries.flatMap(([id, text]) => [[id, text.tileCounts.name], [`${id}-codes`, text.tileCounts.code], [`${id}-capitals`, text.tileCounts.capital]]),
    ) as Record<PackId | `${PackId}-codes` | `${PackId}-capitals`, (count: number) => string>,
  };
}

/** Paketlerin tek bir metni (ülke adı, harita etiketi), paket kimliğiyle: setup.maps, mapLabels. */
export function packField(texts: Record<PackId, PackText>, field: "country" | "mapLabel") {
  return Object.fromEntries(Object.entries(texts).map(([id, text]) => [id, text[field]])) as Record<PackId, string>;
}
