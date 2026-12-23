"use client";

import Image from "next/image";
import { createContext, useContext } from "react";
import { SetupPreviewMap } from "../MapDemo";
import { variantFor } from "@/lib/duel";
import { BOARDS, flagUrl, type BoardId, type GameMode, type QuestionPrompt } from "@/lib/game";
import { messages } from "@/lib/i18n";
import { isPackId } from "@/lib/packs";
import { type Country, useShownCountry } from "@/lib/versus-map";
import { type WorldScope } from "@/lib/world-countries";
import { CountryPicker } from "./CountryPicker";
import { GameIcon, type GameInfo } from "./games";
import { ModeTiles, type ModeBoard } from "./ModeTiles";
import { type IntroGame } from "@/lib/intro-preferences";

/** Ayar ekranının büyük başlatma tuşu, oyunun renginde; altındaki kenar (--press-edge) tuşu basılabilir gösterir. */
const START_BUTTON: Record<IntroGame, { color: string; edge: string }> = {
  ranked: { color: "bg-emerald-500 text-white", edge: "#047857" },
  practice: { color: "bg-amber-400 text-amber-950", edge: "#b45309" },
  friends: { color: "bg-orange-500 text-white", edge: "#c2410c" },
  duel: { color: "bg-orange-500 text-white", edge: "#c2410c" },
  room: { color: "bg-violet-600 text-white", edge: "#4c1d95" },
};

/**
 * Bölüm başlığı: Türk bayrağı ya da dünya simgesi ve haritanın adı, yanında ince bir çizgi. Oyna ve Antrenman'ın mod
 * ekranı koyu zeminde ("dark"), günün meydan okuması sayfası açık zeminde ("light") kullanır; `isSmall` düello ve oda
 * kartında, ülke seçicinin açık hâliyle (CountryPicker) aynı boydadır.
 */
export function SectionTitle({ map, tone = "dark", isSmall = false }: { map: GameMode; tone?: "dark" | "light"; isSmall?: boolean }) {
  const isLight = tone === "light";
  const size = isSmall ? "gap-1.5 text-base short:text-sm lg:text-lg" : "gap-2 text-lg short:text-base lg:text-2xl";
  return (
    <h3 className={`flex items-center font-display font-bold ${size} ${isLight ? "text-slate-900" : "text-white"}`}>
      {map === "turkey" ? (
        <Image alt="" className="h-4 w-auto rounded-[2px] lg:h-5" height={20} src={flagUrl("tr")} unoptimized width={30} />
      ) : (
        <svg aria-hidden="true" className={`${isSmall ? "h-4 w-4 lg:h-5 lg:w-5" : "h-5 w-5 lg:h-6 lg:w-6"} ${isLight ? "text-cyan-600" : "text-cyan-300"}`} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z" />
        </svg>
      )}
      {messages().setup.maps[map]}
      <span aria-hidden="true" className={`h-px flex-1 ${isLight ? "bg-slate-200" : "bg-white/15"}`} />
    </h3>
  );
}

/** Bir haritanın modları: Türkiye'de İller ve Plakalar, pakette bölümler, kodlar ve merkezler (lib/game.ts BOARDS). */
export function boardIdsOf(map: GameMode): BoardId[] {
  return BOARDS.filter((board) => board.mode === map).map((board) => board.id);
}

/** Ülke ve Dünya bölümlerinin yan yana sütunları (alçak ve geniş ekran): iki satırlık ülke dar, üç satırlık eşit. */
export function sectionColumns(isWorldFirst: boolean, countryRows: number): string {
  if (countryRows === 3) return "short:grid-cols-2 lg:grid-cols-2";
  return isWorldFirst ? "short:grid-cols-[3fr_2fr] lg:grid-cols-[3fr_2fr]" : "short:grid-cols-[2fr_3fr] lg:grid-cols-[2fr_3fr]";
}

/**
 * Düello ve odanın mod seçimi, Oyna ekranındaki düzende: açılır menülü ülke bölümü ve Dünya. Menüden seçilen ülke hemen
 * haritanın kendisi olur (önizleme ona geçer); o ülkede de olan tür korunur, yoksa ülkenin ilk modu seçilir.
 */
function VersusModes({ board, map, onPick }: { board: BoardId; map: GameMode; onPick: (board: ModeBoard) => void }) {
  const { known, shown, isWorldFirst } = useShownCountry(map);
  const countryIds = boardIdsOf(shown);
  const pickCountry = (country: Country) => {
    const current = BOARDS.find((candidate) => candidate.id === board)?.variant ?? "normal";
    const variant = variantFor(country, current);
    const next = BOARDS.find((candidate) => candidate.mode === country && candidate.variant === variant);
    if (next) onPick(next);
  };
  const country = (
    <div className="flex min-w-0 flex-col gap-1.5 short:gap-1" key="country">
      <CountryPicker home={known} onPick={pickCountry} shown={shown} tone="light" />
      <ModeTiles ids={countryIds} isCompact label={messages().setup.maps[shown]} onPick={onPick} selected={board} />
    </div>
  );
  return (
    // Bölümler her ekranda alt alta: yan yana dururken yatay telefonda ve küçük iPad'de altı karo tek satıra düşüyor, adlar
    // kesiliyordu ("Kısalt…"). Yalnızca kartın yeterince genişlediği ekranda (xl) yan yana gelirler.
    <div className="grid gap-2.5 short:gap-1.5 xl:grid-cols-2 xl:gap-x-4">
      {!isWorldFirst && country}
      <div className="flex min-w-0 flex-col gap-1.5 short:gap-1" key="world">
        <SectionTitle isSmall map="world" tone="light" />
        <ModeTiles ids={boardIdsOf("world")} isCompact label={messages().setup.maps.world} onPick={onPick} selected={board} />
      </div>
      {isWorldFirst && country}
    </div>
  );
}

/** Soru tipinin ne demek olduğu, önizleme haritasının köşesinde: "Plaka gelir, o ili bul". */
function modeNote(map: GameMode, prompt: QuestionPrompt): string {
  const notes: Partial<Record<QuestionPrompt, string>> = isPackId(map) ? messages().packs[map].notes : messages().setup.notes[map];
  return notes[prompt] ?? "";
}

/** Seçili seçeneğin rengi oyunun rengini izler; SetupShell içindeki seçiciler buradan okur. */
const SelectedClass = createContext("border-cyan-600 bg-cyan-600 text-white");

type SetupShellProps = {
  /** Oyun (Düello ya da Oda); başlık, simge, renkler ve künye ondan gelir. */
  game: GameInfo;
  /** Seçili mod (harita ve soru tipi birlikte: İller, Plakalar, Ülkeler, ABD'nin Kısaltmalar'ı…). */
  board: BoardId;
  onBoardChange: (board: ModeBoard) => void;
  /** Önizlemede sorulan soru tipi ve vurgulanan kapsam (kıta seçilmedikçe vurgu yok). */
  previewPrompt: QuestionPrompt;
  previewScope?: WorldScope;
  onBack: () => void;
  /** Tuşun hemen üstündeki kısa açıklama. */
  note?: string;
  error?: string | null;
  actionLabel: string;
  isActionDisabled: boolean;
  onAction: () => void;
  children?: React.ReactNode;
};

/**
 * Adım 2, Düello ve Oda'da aynı düzen. Solda üstte geri tuşu ve oyunun adı; altında ülke ve Dünya bölümleri, her birinde
 * modların karoları; en altta bu seçimle dönen canlı önizleme. Sağda oyunun kendi
 * ayarları ve panelin sağ üst köşesinde eylem sekmesi. Önizleme her seçimin sonucunu hemen gösterir.
 */
export function SetupShell({
  game,
  board,
  onBoardChange,
  previewPrompt,
  previewScope = "all",
  onBack,
  note,
  error,
  actionLabel,
  isActionDisabled,
  onAction,
  children,
}: SetupShellProps) {
  const map = BOARDS.find((candidate) => candidate.id === board)?.mode ?? "turkey";
  return (
    <SelectedClass.Provider value={game.theme.selected}>
      {/* Dikey ekranda (telefon ya da tablet) harita kartı ve ayarlar alt alta durur; ayarlar uzunsa ekran kayar, harita ezilmez. */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 stacked:overflow-y-auto side:flex-row side:gap-4 lg:gap-5">
        {/* Dikeyde kart içeriğinden kısa olmaz ama boş kalan yeri alır: önizleme büyür, ekranın altı boş kalmaz. */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 rounded-3xl border-2 border-slate-200 bg-white p-3 stacked:flex-[1_0_auto] short:gap-1.5 lg:gap-3 lg:p-5">
          <div className="flex shrink-0 items-center gap-2.5 lg:gap-3">
            <BackButton onClick={onBack} />
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl short:h-8 short:w-8 lg:h-12 lg:w-12 lg:rounded-2xl ${game.theme.tile}`}>
              <GameIcon className="h-5 w-5 lg:h-7 lg:w-7" game={game.id} />
            </span>
            <div className="min-w-0">
              <p className="font-display text-2xl leading-none font-bold text-slate-900 short:text-xl lg:text-4xl">{game.title}</p>
              {/* Her künyenin önünde bir nokta durur; satırın başına düşen nokta kabın solundaki taşma alanında kalıp
                  gizlenir. Satır kırılınca "• Sıralamaya işlenir" gibi noktayla başlayan satır olmaz. */}
              <p className="mt-0.5 overflow-hidden text-xs text-slate-500 lg:mt-1 lg:text-sm">
                <span className="-ml-3 flex flex-wrap items-center gap-x-2">
                  {game.facts.map((fact) => (
                    <span className="flex items-center gap-2 whitespace-nowrap" key={fact}>
                      <span aria-hidden="true" className="h-1 w-1 shrink-0 rounded-full bg-slate-300" />
                      {fact}
                    </span>
                  ))}
                </span>
              </p>
            </div>
          </div>

          {/* Harita ve soru tipi tek seçimde: ülkenin ve Dünya'nın küçük mod karoları. */}
          <div className="shrink-0">
            <VersusModes board={board} map={map} onPick={onBoardChange} />
          </div>

          {/* Harita dar ekranlarda üstte kalır; ezilmemesi için kendi asgari yüksekliği var. Soru tipinin ne demek olduğu
              haritanın sol alt köşesinde (denizde) kısa bir not olarak durur. Ülke paketleri Türkiye ve Dünya gibi yatay
              değildir; dikey telefonda not Almanya'nın güneyini örtmesin diye altta ona bir şerit ayrılır. */}
          <div
            className={`map-sea relative flex flex-1 items-center justify-center overflow-hidden rounded-2xl p-2 short:min-h-[6rem] side:min-h-0 ${
              isPackId(map) ? "min-h-[11.5rem] portrait-phone:[--note-band:1.5rem]" : "min-h-[10rem]"
            }`}
          >
            <SetupPreviewMap mode={map} prompt={previewPrompt} scope={previewScope} />
            <p className="pointer-events-none absolute bottom-2 left-2 max-w-[85%] rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500 shadow-sm lg:px-3 lg:py-1 lg:text-sm">
              {modeNote(map, previewPrompt)}
            </p>
          </div>
        </div>

        {/* Yatay telefonda ekranın büyük kısmı ayarlara ayrılır, seçiciler rahat sığar. Büyük başlatma tuşu panelin en
            üstünde durur: dikey telefonda da kaydırmadan görünür. */}
        <aside className="flex w-full shrink-0 flex-col overflow-hidden rounded-3xl border-2 border-slate-200 bg-white side:w-[44%] side:lg:w-[24rem] side:xl:w-[26rem]">
          <div className="shrink-0 px-3 pt-3 pb-1.5 short:px-2.5 short:pt-2.5 lg:px-5 lg:pt-5">
            <button
              className={`press flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl py-3 font-display text-2xl font-bold uppercase tracking-wide focus-visible:ring-4 focus-visible:ring-cyan-200 focus-visible:outline-none disabled:cursor-wait disabled:opacity-60 short:py-2 short:text-xl lg:py-4 lg:text-3xl ${START_BUTTON[game.id].color}`}
              disabled={isActionDisabled}
              onClick={onAction}
              style={{ "--press-edge": START_BUTTON[game.id].edge } as React.CSSProperties}
              type="button"
            >
              <svg aria-hidden="true" className="h-6 w-6 lg:h-8 lg:w-8" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2Z" />
              </svg>
              {actionLabel}
            </button>
          </div>
          <p className="shrink-0 pt-3 pl-4 text-xs font-bold tracking-[0.15em] text-slate-400 uppercase short:pt-2 short:pl-3 lg:pt-5 lg:pl-7">{messages().setup.settings}</p>

          <div className="flex min-h-0 flex-1 flex-col px-4 pt-3 pb-4 short:px-3 short:pt-2 short:pb-3 lg:px-7 lg:pt-4 lg:pb-7">
            {/* Ayarlar taşarsa kendi içinde kayar. */}
            <div className="-mx-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-1 short:gap-2 lg:gap-5">{children}</div>

            {error && <p className="mt-2 text-center text-sm font-semibold text-rose-600">{error}</p>}
            {note && <p className="mt-3 text-center text-xs text-slate-500 short:hidden">{note}</p>}
          </div>
        </aside>
      </div>
    </SelectedClass.Provider>
  );
}

/** Oyun seçimine dönüş: grubun adının solunda yalnızca okun durduğu yuvarlak tuş. */
function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      aria-label={messages().setup.backToGames}
      className="hit-area flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:border-cyan-300 hover:text-cyan-700 focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none short:h-8 short:w-8 lg:h-11 lg:w-11"
      onClick={onClick}
      title={messages().setup.backToGames}
      type="button"
    >
      <svg aria-hidden="true" className="h-4 w-4 lg:h-5 lg:w-5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
        <path d="M19 12H5M11 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

const NOTE_VISIBILITY = { all: "", tall: "short:hidden", short: "hidden short:block" };

/**
 * Ayar satırı: etiket üstte, seçici altta. Alçak (yatay telefon) ekranda etiket solda, seçici sağda durur; panelin
 * yüksekliği ayarlara ve eylem tuşuna böyle yetiyor.
 */
export function Field({
  label,
  htmlFor,
  note,
  noteOn = "all",
  children,
}: {
  label: string;
  htmlFor?: string;
  note?: string;
  /**
   * Notun hangi ekranlarda görüneceği: "tall" alçak ekranda gizler (not seçeneklerde zaten yazanı tekrarlıyorsa),
   * "short" yalnızca alçak ekranda gösterir (seçeneklerin kendi açıklaması orada gizlendiyse).
   */
  noteOn?: "all" | "tall" | "short";
  children: React.ReactNode;
}) {
  const labelClass = "mb-2 block text-sm font-bold text-slate-900 short:mb-0 short:text-xs";
  return (
    <div className="short:grid short:grid-cols-[4.5rem_minmax(0,1fr)] short:items-center short:gap-x-2">
      {htmlFor ? (
        <label className={labelClass} htmlFor={htmlFor}>
          {label}
        </label>
      ) : (
        <p className={labelClass}>{label}</p>
      )}
      <div className="min-w-0">{children}</div>
      {note && <p className={`mt-2 text-xs text-slate-500 short:col-span-2 short:mt-1 ${NOTE_VISIBILITY[noteOn]}`}>{note}</p>}
    </div>
  );
}

/** İki-üç seçenekli açık seçici (İsim / Bayrak, Şehir / Plaka, 15 dk / 30 dk / 1 saat). */
export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const selectedClass = useContext(SelectedClass);
  return (
    <div aria-label={label} className="inline-flex max-w-full shrink-0 flex-wrap rounded-full border border-slate-200 bg-white p-0.5" role="radiogroup">
      {options.map((option) => (
        <button
          aria-checked={value === option.id}
          className={`rounded-full px-4 py-1.5 text-sm font-bold transition short:px-3 short:py-1 focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none ${
            value === option.id ? `${selectedClass} shadow-sm` : "text-slate-500 hover:text-slate-800"
          }`}
          key={option.id}
          onClick={() => onChange(option.id)}
          role="radio"
          type="button"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function ScopeChip({
  label,
  count,
  isSelected,
  className = "",
  onClick,
}: {
  label: string;
  count: number;
  isSelected: boolean;
  className?: string;
  onClick: () => void;
}) {
  const selectedClass = useContext(SelectedClass);
  return (
    <button
      aria-checked={isSelected}
      className={`flex items-baseline justify-between gap-2 rounded-xl border px-3 py-1.5 text-sm font-bold transition short:px-2 short:py-1 focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none ${className} ${
        isSelected ? `${selectedClass} shadow-sm` : "border-slate-200 bg-white text-slate-700 hover:border-cyan-300 hover:text-cyan-700"
      }`}
      onClick={onClick}
      role="radio"
      type="button"
    >
      {label}
      <span className={`text-xs font-semibold tabular-nums ${isSelected ? "opacity-75" : "text-slate-400"}`}>{count}</span>
    </button>
  );
}
