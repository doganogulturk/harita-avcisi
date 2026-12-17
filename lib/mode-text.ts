import { isCapitalChoice, isCodeChoice, isFlagChoice, isPlateChoice, type GameMode, type PlayChoice, type Question } from "@/lib/game";
import { currentLocale, messages } from "@/lib/i18n";
import { isPackId, packPlaceCode, packPlaceSeat } from "@/lib/packs";
import { capitalOf } from "@/lib/world-capitals";

/**
 * Moda göre değişen soru metinleri tek yerde: Türkiye ve Dünya kendi metinlerini (messages().game) kullanır, ülke
 * paketleri kendi bölümlerinin sözcüğüyle (messages().packs, "Bu hangi eyalet?").
 */

/** Yanlış cevabın yanındaki "Komşu il / ülke / eyalet" rozeti. */
export function neighborBadgeText(mode: GameMode): string {
  return isPackId(mode) ? messages().packs[mode].neighborBadge : messages().game.neighborBadge[mode];
}

/** Paket sorusunun gösterimi: ad, kod ya da merkez. */
function packPrompt(choice: PlayChoice): "name" | "code" | "capital" {
  return isCodeChoice(choice) ? "code" : isCapitalChoice(choice) ? "capital" : "name";
}

/** Şıklı soruda üst çubuğun sorusu: yerin adı verilmez (haritada işaretlidir), ne sorulduğu söylenir. */
export function markedPromptText(choice: PlayChoice): string {
  if (isPackId(choice.mode)) return messages().packs[choice.mode].marked[packPrompt(choice)];
  const prompts = messages().game.markedPrompt;
  if (isFlagChoice(choice)) return prompts.flag;
  if (isCapitalChoice(choice)) return prompts.capital;
  if (isPlateChoice(choice)) return prompts.plate;
  return choice.mode === "turkey" ? prompts.turkey : prompts.world;
}

/** Komşuluk sorusunun kalıpları: olumlu sorunun konudan önce ve sonraki parçaları, olumsuz sorunun kalıbı. */
export function neighborQuestionText(choice: PlayChoice): { before: string; after: string; negative: string } {
  if (isPackId(choice.mode)) {
    const pack = messages().packs[choice.mode];
    const prompt = packPrompt(choice);
    return { ...pack.neighborQuestion[prompt], negative: pack.neighborQuestionNot[prompt] };
  }
  const game = messages().game;
  const kind = isPlateChoice(choice) ? "plate" : isFlagChoice(choice) ? "flag" : isCapitalChoice(choice) ? "capital" : choice.mode === "turkey" ? "turkey" : "world";
  return { ...game.neighborQuestion[kind], negative: game.neighborQuestionNot[kind] };
}

/** Başkent sorusunun ekran okuyucu için öncesi ve sonrası ("Başkenti … olan eyalet hangisi?"). */
export function capitalQuestionText(mode: GameMode): { before: string; after: string } {
  if (isPackId(mode)) return { before: messages().packs[mode].capitalBefore, after: messages().packs[mode].capitalAfter };
  return { before: messages().game.capitalBefore, after: messages().game.capitalAfter };
}

/** Sorulan yerin başkenti (dünyada ülkenin, pakette bölümün merkezi); başkent turu değilse ya da yoksa undefined. */
export function questionCapital(choice: PlayChoice, question: Question | undefined): string | undefined {
  if (!question || !isCapitalChoice(choice)) return undefined;
  if ("pack" in question) return packPlaceSeat(question.pack, question.id, currentLocale());
  return "code" in question ? capitalOf(question.code) : undefined;
}

/** Bir yerin başkenti, kimliğinden (şıklar, sonuç ekranı). */
export function locationCapital(mode: GameMode, locationId: string): string | undefined {
  if (isPackId(mode)) return packPlaceSeat(mode, locationId, currentLocale());
  return mode === "world" ? capitalOf(locationId) : undefined;
}

/** Kodlar turunda bir yerin kodu ("CA"); kod turu değilse undefined. */
export function locationCode(choice: PlayChoice, locationId: string): string | undefined {
  return isPackId(choice.mode) && isCodeChoice(choice) ? packPlaceCode(choice.mode, locationId) : undefined;
}

/** Kodlar turunda sorunun ekran okuyucu metni ("Bu kısaltma hangi eyaletin?"). */
export function codeQuestionText(mode: GameMode): string {
  return isPackId(mode) ? messages().packs[mode].codeQuestion : messages().game.plateQuestion;
}
