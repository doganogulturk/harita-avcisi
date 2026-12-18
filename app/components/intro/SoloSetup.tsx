"use client";

import { useRouter } from "next/navigation";
import { BOARDS, packChoice, turkeyChoice, worldChoice, type BoardId, type GameMode, type PlayChoice, type WorldPrompt } from "@/lib/game";
import { setHomeCountry, useHomeCountry } from "@/lib/home-country";
import { isPackId, packPlaces } from "@/lib/packs";
import { messages } from "@/lib/i18n";
import { setIntroMap, setPlayKind, setQuestionPrompt, setTurkeyPrompt, setWorldScope, useAnswerStyle, usePlayKind } from "@/lib/intro-preferences";
import { provinces } from "@/lib/turkish-plates";
import { capitalOf } from "@/lib/world-capitals";
import { neighborPool } from "@/lib/neighbors";
import { countryPuzzleRows, type PuzzleRow, worldPuzzleRows } from "@/lib/puzzle-rows";
import { CONTINENTS, countries, countriesIn, isContinentScope, scopeCountryCount, scopeLocationIds, type WorldScope } from "@/lib/world-countries";
import { CountryPicker } from "./CountryPicker";
import { SectionTitle } from "./SetupParts";
import { type ModeBoard } from "./ModeTiles";
import { ModeList, PuzzleList } from "./ModeList";
import { StyleGlyph, StylePicker } from "./StylePicker";
import { GameIcon, gameInfo } from "./games";

/**
 * Kapsamda sorulacak ülke sayısı; başkent turunda başkenti listede olmayanlar (tartışmalılar, bağlı topraklar) sayılmaz.
 * Komşuluk turunda yalnızca kapsamda kara komşusu olan ülkeler sorulur (app/page.tsx poolFor ile aynı kural).
 */
function questionCount(scope: WorldScope, prompt: WorldPrompt, isNeighbors: boolean): number {
  if (isNeighbors) {
    const pool = (isContinentScope(scope) ? countriesIn(scope) : countries).filter((country) => prompt !== "capital" || capitalOf(country.code));
    return neighborPool("world", pool).length;
  }
  return prompt === "capital" ? [...scopeLocationIds(scope)].filter((code) => capitalOf(code)).length : scopeCountryCount(scope);
}

const WORLD_PROMPT: Partial<Record<BoardId, WorldPrompt>> = { "world-hard": "name", "world-flags": "flag", "world-capitals": "capital" };

const WORLD_BOARDS: BoardId[] = ["world-hard", "world-flags", "world-capitals"];

/** Bir ülkenin modları: Türkiye'de İller ve Plakalar, pakette bölümler, kodlar ve merkezler (lib/game.ts BOARDS). */
function countryBoards(country: GameMode): BoardId[] {
  return BOARDS.filter((board) => board.mode === country).map((board) => board.id);
}

/** Yan yana iki bölümün sütunları: iki satırlık Türkiye dar, üç satırlık bölümler eşit. */
function columnsFor(home: string, countryRows: number): string {
  if (countryRows === 3) return "short:grid-cols-2 lg:grid-cols-2";
  return home === "none" ? "short:grid-cols-[3fr_2fr] lg:grid-cols-[3fr_2fr]" : "short:grid-cols-[2fr_3fr] lg:grid-cols-[2fr_3fr]";
}

/** Ev ülkesi yokken ülke bölümünün önerdiği ülke. */
const SUGGESTED_COUNTRY = "us";

type SoloSetupProps = {
  scope: WorldScope;
  /** Haritası yüklenmiş modlar; yüklenmeyen haritanın karosu "hazırlanıyor" der. */
  readyModes: GameMode[];
  onBack: () => void;
  onPlay: (choice: PlayChoice) => void;
};

/**
 * Adım 2, Oyna: sağ üstteki Antrenman anahtarı, soru biçimi ve mod listesi; dokunulan modun turu hemen başlar. "Tamamla"
 * seçiliyken liste tamamlanabilen haritalardır (İller, İlçeler, paketin bölümleri, Ülkeler) ve Başla bulmaca sayfasını açar;
 * bu oyun zaten süresiz olduğu için Antrenman anahtarı gizlenir. Anahtar
 * kapalıyken tur 10 soru ve 120 saniyedir ve kaydedilir; açıkken süresiz, sınırsız ve kaydedilmez, dünya modları için kıta
 * seçimi Dünya başlığının altında tek satırdır. Anahtar başlığın altındaki kuralı ve rozetin rengini değiştirir, seçim
 * hatırlanır (usePlayKind). İkisi de giriş istemez ve bağlantı olmadan da oynanır.
 */
export function SoloSetup({ scope, readyModes, onBack, onPlay }: SoloSetupProps) {
  const router = useRouter();
  const storedKind = usePlayKind();
  const style = useAnswerStyle();
  const isComplete = style === "complete";
  // Tamamla süresizdir; anahtarın konumu korunur ama ekran Oyna'nın renginde kalır.
  const kind = isComplete ? "ranked" : storedKind;
  const game = gameInfo(kind);
  const { setup, home: homeText } = messages();
  const isPractice = kind === "practice";

  // Komşuluk Oyna'da da Antrenman'da da seçilebilir ve beş modun hepsinde açıktır. Oyna'da komşuluk turu 10 soru ve 120
  // saniyedir ama kaydedilmez (sonuç ekranı söyler): kayıt, sorunun konusunu bilmediği için rozetleri ve zayıf yer listesini bozardı.
  const isNeighbors = style === "neighbors";
  // Ülke bölümü ev ülkesini gösterir; ev ülkesi yoksa ("none") Dünya öne geçer, ülke bölümü "Bir ülke seç" der ve ABD'yi önerir.
  const home = useHomeCountry();
  const country = home === "none" ? SUGGESTED_COUNTRY : home;

  // Seçilen soru biçimi turun seçimine eklenir; "tekrar oyna", "bunları çalış" ve oyun içi mod değiştirme onu korur.
  // Komşuluk turu aynı zamanda şıklı bir turdur.
  const withStyle = (choice: PlayChoice): PlayChoice => {
    if (isNeighbors) return { ...choice, choices: true, neighbors: true };
    return style === "choose" ? { ...choice, choices: true } : choice;
  };

  const pick = (board: ModeBoard) => {
    if (isPackId(board.mode)) {
      // Paket turu ev ülkesini de belirler: "Bir ülke seç"in önerisinden oynayan oyuncuya bir dahaki sefere aynı ülke açılır.
      if (home === "none") setHomeCountry(board.mode);
      onPlay(withStyle(packChoice(kind, board.mode, board.variant === "codes" ? "code" : board.variant === "capitals" ? "capital" : "name")));
      return;
    }
    // Düello ve oda yalnızca Türkiye ve Dünya'yı bilir; ortak harita seçimine paketler yazılmaz.
    setIntroMap(board.mode);
    const worldPrompt = WORLD_PROMPT[board.id];
    if (worldPrompt) {
      setQuestionPrompt(worldPrompt);
      onPlay(withStyle(worldChoice(kind, scope, worldPrompt)));
    } else {
      const turkeyPrompt = board.id === "turkey-plates" ? "plate" : "name";
      setTurkeyPrompt(turkeyPrompt);
      onPlay(withStyle(turkeyChoice(kind, turkeyPrompt)));
    }
  };

  const countFor = (id: BoardId) => {
    const worldPrompt = WORLD_PROMPT[id];
    if (worldPrompt) return questionCount(isPractice ? scope : "all", worldPrompt, isNeighbors);
    const mode = BOARDS.find((board) => board.id === id)?.mode;
    if (mode && isPackId(mode)) return isNeighbors ? neighborPool(mode, packPlaces(mode)).length : packPlaces(mode).length;
    return provinces.length;
  };

  const disabledReasonFor = (id: BoardId) => {
    const mode = BOARDS.find((board) => board.id === id)?.mode ?? "world";
    return readyModes.includes(mode) ? null : setup.preparing;
  };

  const openPuzzle = (row: PuzzleRow) => {
    // Paket bulmacası da ev ülkesini belirler, Oyna'daki gibi.
    if (home === "none" && isPackId(row.id)) setHomeCountry(row.id);
    router.push(row.href);
  };

  const countryTitle = <CountryPicker home={home} onPick={setHomeCountry} shown={country} />;
  const countryRows = isComplete ? countryPuzzleRows(country) : null;
  const countrySection = countryRows ? (
    <PuzzleList key="country" map={country} onPick={openPuzzle} rows={countryRows} title={countryTitle} />
  ) : (
    <ModeList
      countFor={countFor}
      disabledReasonFor={disabledReasonFor}
      ids={countryBoards(country)}
      key="country"
      map={country}
      onPick={pick}
      title={countryTitle}
    />
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pb-3 short:gap-2 lg:gap-6">
      <div className="flex shrink-0 items-center gap-3 lg:gap-4">
        <button
          aria-label={setup.backToGames}
          className="hit-area flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/25 text-white/85 transition hover:border-white/60 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none short:h-8 short:w-8 lg:h-12 lg:w-12"
          onClick={onBack}
          title={setup.backToGames}
          type="button"
        >
          <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
            <path d="M19 12H5M11 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {/* Dar telefonda (SE) rozet gizlenir: başlık ve anahtar yan yana sığsın. */}
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl max-[22.5rem]:hidden short:h-8 short:w-8 lg:h-14 lg:w-14 lg:rounded-2xl ${game.theme.badge}`}>
          {isComplete ? (
            <StyleGlyph className="h-6 w-6 short:h-5 short:w-5 lg:h-8 lg:w-8" id="complete" />
          ) : (
            <GameIcon className="h-6 w-6 short:h-5 short:w-5 lg:h-8 lg:w-8" game={kind} />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-3xl leading-none font-bold text-white short:text-2xl lg:text-5xl">{gameInfo("ranked").title}</h2>
          <p className={`mt-1 line-clamp-2 text-xs font-semibold short:mt-0.5 short:truncate lg:text-base ${isPractice ? "text-amber-200" : "text-cyan-100/75"}`}>{isComplete ? homeText.mapGamesNote : game.facts.join(" · ")}</p>
        </div>
        {/* Antrenman anahtarı: açıkken süre ve soru sınırı kalkar, tur kaydedilmez; rozet konisiyle sarıya döner. Tamamla'da gizlidir. */}
        {!isComplete && (
          <button
            aria-checked={isPractice}
            className="hit-area flex shrink-0 items-center gap-2 rounded-full text-white/85 max-[24rem]:flex-col max-[24rem]:gap-1 transition hover:text-white focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none lg:gap-3"
            onClick={() => setPlayKind(isPractice ? "ranked" : "practice")}
            role="switch"
            type="button"
          >
            <span className={`text-xs font-bold max-[24rem]:text-[11px] max-[24rem]:leading-none lg:text-base ${isPractice ? "text-amber-200" : ""}`}>{gameInfo("practice").title}</span>
            <span className={`relative h-6 w-10 shrink-0 rounded-full transition-colors lg:h-8 lg:w-14 ${isPractice ? "bg-amber-400" : "bg-white/20"}`}>
              <span
                className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none lg:h-7 lg:w-7 ${isPractice ? "translate-x-4 lg:translate-x-6" : ""}`}
              />
            </span>
          </button>
        )}
      </div>

      {/* Soru biçimi: dört kart. Seçim hatırlanır; seçili kart oyunun renginde dolar. Eskiden küçük bir pil satırıydı
          ve ayar olduğu anlaşılmıyordu. */}
      <StylePicker isSaved={!isPractice} map={country} selectedClass={game.theme.selected} />

      {/* Ülke ve Dünya, her biri tek renkli (Türkiye kırmızı, paketler mor, Dünya mavi) gruplanmış bir liste: solda modun görseli,
          ortada adı, sağda Başla. Alçak ve geniş ekranda iki bölüm yan yana; sütunlar satır sayısıyla orantılı. */}
      <div className={`grid shrink-0 gap-5 short:gap-4 lg:gap-8 ${columnsFor(home, countryRows ? countryRows.length : countryBoards(country).length)}`}>
        {home !== "none" && countrySection}

        {isComplete ? (
          <PuzzleList map="world" onPick={openPuzzle} rows={worldPuzzleRows()} title={<SectionTitle map="world" />} />
        ) : (
          <ModeList
            countFor={countFor}
            disabledReasonFor={disabledReasonFor}
            belowTitle={
              isPractice ? (
                <div aria-label={setup.worldScope} className="flex flex-wrap gap-1.5 lg:gap-2" role="radiogroup">
                  {[{ id: "all" as WorldScope, label: setup.all }, ...CONTINENTS.map((continent) => ({ id: continent.id as WorldScope, label: continent.label }))].map((option) => (
                    <button
                      aria-checked={scope === option.id}
                      className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-bold transition focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none sm:px-3 lg:px-3.5 lg:py-1.5 lg:text-sm ${
                        scope === option.id ? "border-amber-300 bg-amber-400 text-amber-950" : "border-white/20 text-white/80 hover:border-white/50 hover:text-white"
                      }`}
                      key={option.id}
                      onClick={() => setWorldScope(option.id)}
                      role="radio"
                      type="button"
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              ) : null
            }
            ids={WORLD_BOARDS}
            map="world"
            onPick={pick}
            title={<SectionTitle map="world" />}
          />
        )}

        {home === "none" && countrySection}
      </div>
    </div>
  );
}
