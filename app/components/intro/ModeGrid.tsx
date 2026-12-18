"use client";

import { useHomeCountry } from "@/lib/home-country";
import { messages } from "@/lib/i18n";
import { type AnswerStyle, type IntroGame, setAnswerStyle, setChooseStyleSeen, setNeighborsStyleSeen } from "@/lib/intro-preferences";
import { dailyProgress, hoursMinutes, useNextDailyCountdown } from "./DailyChallenge";
import { GameIcon, groupInfo } from "./games";
import { LiveMap } from "./LiveMap";
import { StyleGlyph } from "./StylePicker";
import { type DailyStatus } from "@/lib/daily";

type ModeGridProps = {
  /** Kartın açılış animasyonu, başlıktan sonra sırayla gelir. */
  introDelayMs: number;
  /** Kartlar arasındaki açılış gecikmesi farkı. */
  introStepMs: number;
  /** Açılış perdesi sürerken canlı harita beklesin: ilk parçalar perdenin arkasında yeşile dönmesin. */
  isIntroPlaying: boolean;
  onSelect: (game: IntroGame) => void;
  /** Günün meydan okuması kartı (sunucu bağlantısı yoksa verilmez): bugünkü durum ve sayfayı açma. */
  daily?: { status: DailyStatus | null; onOpen: () => void };
};

/**
 * Adım 1, oyun menüsü: en üstte ev ülkesinin canlı haritası (LiveMap; parçalar sırayla yerine oturur), büyük OYNA tuşu
 * ("Bul, seç, tamamla": soru biçimleri, Haritayı tamamla ve Antrenman onun ayar ekranındadır), altında dört hızlı başla
 * kartı (Oyna ekranını o biçimle açar), tam genişlikte Arkadaşlarla (Düello, Oda ve kodla katılma) ve en altta günün meydan okuması
 * girişi: bugünün özetini gösteren, açık sayfanın kapalı başlığı gibi görünen tek bir şerit; dokununca alttan açılan
 * sayfada (DailySheet) Türkiye ve Dünya bölümleri ve modlar seçilir. Geniş ve yatay ekranda şerit akışta, dikey telefonda
 * ekranın altına sabittir (DailyDock). Hepsi ortada tek sütundur. Tuşlar basılabilir oyun tuşlarıdır (globals.css, .press).
 * Ekran yetmezse liste kayar.
 */
export function ModeGrid({ introDelayMs, introStepMs, isIntroPlaying, onSelect, daily }: ModeGridProps) {
  const { home } = messages();
  const homeCountry = useHomeCountry();
  const delay = (step: number) => ({ "--intro-delay": `${introDelayMs + introStepMs * step}ms` }) as React.CSSProperties;

  return (
    <div className="-mx-1.5 flex min-h-0 w-[calc(100%+0.75rem)] flex-1 flex-col items-center justify-center gap-6 overflow-y-auto px-1.5 pt-1 pb-3 short:gap-3">
      <div className="intro-focus flex min-h-0 w-full min-w-0 flex-1 flex-col items-center justify-center gap-4 short:gap-2 lg:landscape:flex-row lg:landscape:gap-10 xl:landscape:gap-16" style={delay(0)}>
        {/* Canlı harita: ev ülkesi (yoksa dünya). Tuşlardan artan yeri doldurur, bir üst sınıra kadar; ekran alçaldıkça
            küçülür, böylece ana ekran hiçbir boyutta kaymaz. Çok alçak ekranda (yatay telefon, SE) gizlenir. Geniş yatay
            ekranda (dizüstü, yatay tablet) solda büyük durur, tuşlar sağda. */}
        <div className="flex min-h-0 w-full max-w-md flex-1 basis-0 items-center short:hidden max-h-48 sm:max-h-56 lg:max-h-64 xl:max-w-lg lg:landscape:h-[min(30rem,65vh)] lg:landscape:max-h-none lg:landscape:max-w-xl [@media(max-height:40rem)]:hidden">
          <LiveMap map={homeCountry === "none" ? "world" : homeCountry} paused={isIntroPlaying} />
        </div>
        <div className="flex w-full max-w-md flex-col items-center gap-4 short:gap-2 xl:max-w-lg lg:landscape:shrink-0">
          {/* Alçak telefonda (SE gibi) slogan gizlenir: ana ekran kaydırmadan sığsın. */}
          <p className="text-center text-sm font-bold text-cyan-100/80 short:hidden [@media(max-height:40rem)]:hidden lg:text-lg">{home.tagline}</p>
          <PlayHero onFriends={() => onSelect("friends")} onPlay={() => onSelect("ranked")} onQuickStart={(style) => {
            setAnswerStyle(style);
            if (style === "choose") setChooseStyleSeen();
            if (style === "neighbors") setNeighborsStyleSeen();
            onSelect("ranked");
          }} />
        </div>
      </div>

      {/* Günün meydan okuması girişi: geniş ve yatay ekranda tuşların altında akışta durur. Dikey telefonda
          ekranın altına sabitlenir (aşağıdaki DailyDock); orada ızgara içinde çizilmez. Sunucu bağlantısı yoksa hiç çizilmez. */}
      {daily && (
        <div className="intro-focus hidden w-full min-w-0 max-w-md sm:block portrait-phone:hidden xl:max-w-lg" style={delay(1)}>
          <DailyEntry onOpen={daily.onOpen} status={daily.status} />
        </div>
      )}
      {/* Sabit şeridin altında kalan son satır görünsün: şerit kadar boşluk. */}
      {daily && <div aria-hidden="true" className="hidden h-16 shrink-0 portrait-phone:block" />}
    </div>
  );
}

/**
 * Ana ekranın asıl kutusu: büyük, hafifçe nabız gibi atan yeşil OYNA ("Bul, seç, tamamla"); tuş Oyna'nın ayar ekranını
 * açar (Antrenman orada bir anahtardır). Altında hızlı başla kartları ve tam genişlikte turuncu Arkadaşlarla (Düello, Oda
 * ve kodla katılma).
 */
function PlayHero({ onPlay, onFriends, onQuickStart }: { onPlay: () => void; onFriends: () => void; onQuickStart: (style: AnswerStyle) => void }) {
  const { home } = messages();
  // xl'de başlıklar büyür (TITLE_CLASS); blok da genişler ki "Arkadaşlarla" karoya sığsın.
  return (
    <div className="flex w-full max-w-md flex-col gap-3 short:gap-2 lg:gap-4 xl:max-w-lg">
      {/* Simge solda, başlık ve kural sağında sola yaslı: Arkadaşlarla tuşuyla aynı düzen. Simge iki satırın yüksekliğine
          yayıldığı için eskisinden büyüktür. */}
      <button
        className="press play-breathe flex w-full cursor-pointer items-center gap-4 rounded-3xl border-2 border-emerald-300/60 bg-emerald-500 px-6 pt-4 pb-3.5 text-left text-white transition-colors [--press-depth:7px] [--press-edge:#047857] focus-visible:ring-4 focus-visible:ring-emerald-200 focus-visible:outline-none short:gap-3 short:pt-2.5 short:pb-2 lg:gap-6 lg:pt-4 lg:pb-3.5"
        onClick={onPlay}
        type="button"
      >
        <svg aria-hidden="true" className="h-12 w-12 shrink-0 drop-shadow-[0_2px_0_rgb(4_120_87)] short:h-8 short:w-8 lg:h-16 lg:w-16" fill="currentColor" viewBox="0 0 24 24">
          <path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2Z" />
        </svg>
        <span className="flex min-w-0 flex-col">
          <span className="font-display text-5xl leading-none font-bold tracking-wide uppercase drop-shadow-[0_2px_0_rgb(4_120_87)] short:text-3xl lg:text-7xl">{home.play}</span>
          <span className="mt-2 text-xs font-bold text-emerald-50/90 short:mt-1 lg:text-base">{home.playHint}</span>
        </span>
      </button>
      <QuickStart onPick={onQuickStart} />
      <FriendsTile onClick={onFriends} />
    </div>
  );
}

/** Hızlı başla kartlarının simge renkleri: her soru biçiminin kendi rengi. */
const QUICK_TONES: Record<AnswerStyle, string> = {
  tap: "bg-cyan-500 text-white",
  choose: "bg-violet-500 text-white",
  neighbors: "bg-amber-400 text-amber-950",
  complete: "bg-emerald-500 text-white",
};

/**
 * Hızlı başla: dört soru biçimi (Dokun, Şıklı, Komşuluk, Tamamla), simge, ad ve ne yapıldığını söyleyen kısa bir satırla.
 * Hem modları tanıtır hem kısayoldur: dokununca Oyna ekranı o biçim seçili açılır. Telefonda 2×2; yatay telefonda tek
 * satır ve yalnız ad (yer yok).
 */
function QuickStart({ onPick }: { onPick: (style: AnswerStyle) => void }) {
  const { home, setup } = messages();
  const items: { id: AnswerStyle; label: string }[] = [
    { id: "tap", label: setup.styleTap },
    { id: "choose", label: setup.styleChoose },
    { id: "neighbors", label: setup.styleNeighbors },
    { id: "complete", label: setup.styleComplete },
  ];
  return (
    <section aria-labelledby="quick-start" className="w-full">
      <h2 className="mb-1.5 px-0.5 text-[11px] font-bold tracking-[0.15em] text-cyan-100/85 uppercase short:hidden lg:mb-2 lg:text-xs" id="quick-start">
        {home.quickStart}
      </h2>
      <div className="grid grid-cols-2 gap-2 short:grid-cols-4 lg:gap-3">
        {items.map((item) => (
          <button
            className="press press-sm flex min-w-0 cursor-pointer items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.08] px-2.5 py-2 text-left text-white [--press-edge:rgb(0_0_0/0.25)] hover:bg-white/[0.13] focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none max-[22.5rem]:gap-1.5 max-[22.5rem]:px-2 short:justify-center short:py-2 lg:gap-3 lg:px-3.5 lg:py-2.5"
            key={item.id}
            onClick={() => onPick(item.id)}
            type="button"
          >
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl max-[22.5rem]:h-8 max-[22.5rem]:w-8 short:hidden lg:h-11 lg:w-11 ${QUICK_TONES[item.id]}`}>
              <StyleGlyph className="h-5 w-5 lg:h-7 lg:w-7" id={item.id} />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="max-w-full truncate font-display text-sm leading-tight font-bold lg:text-lg">{item.label}</span>
              {/* Açıklama kesilmez, dar ekranda ikinci satıra iner. */}
              <span className="line-clamp-2 text-[11px] leading-snug font-semibold text-white/65 short:hidden lg:text-sm">{home.quickNotes[item.id]}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** Karonun görünüşü: simge solda, ad ve not sağda. */
const TILE_CLASS =
  "press press-sm relative flex min-w-0 cursor-pointer items-center gap-2.5 rounded-2xl border-2 px-3 text-left max-[23rem]:gap-1.5 max-[23rem]:px-2 focus-visible:ring-4 focus-visible:ring-white/50 focus-visible:outline-none lg:gap-3.5 lg:rounded-3xl lg:px-4 xl:px-5";

const TITLE_CLASS = "max-w-full truncate font-display text-base leading-tight font-bold short:text-sm max-[23rem]:text-sm lg:text-xl xl:text-2xl";

/** Arkadaşlarla: Düello, Oda ve kodla katılma tek kapıda; tam genişlikte, oyunun turuncusunda. */
function FriendsTile({ onClick }: { onClick: () => void }) {
  const { home } = messages();
  return (
    <button className={`${TILE_CLASS} border-orange-300/60 bg-orange-500 py-2.5 text-white [--press-edge:#c2410c] short:py-1.5 lg:py-5`} onClick={onClick} type="button">
      <GameIcon className="h-7 w-7 shrink-0 short:h-5 short:w-5 max-[23rem]:h-5 max-[23rem]:w-5 lg:h-10 lg:w-10" game="friends" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={TITLE_CLASS}>{groupInfo("friends").title}</span>
        <span className="max-w-full truncate text-[11px] font-semibold opacity-85 short:hidden lg:text-sm">{home.tileNotes.friends}</span>
      </span>
    </button>
  );
}

/**
 * Günlük: günün meydan okumasının girişi, ana ekranın altında tam genişlikte tek bir satırdır (dar telefonda yer
 * kaplamaz). Başlığın yanında bugünün özeti durur: kaç mod bitti (Bugün 2/5; hepsi bitince "Bugünün hepsi tamam"), gün
 * serisi ve sonraki meydan okumaya kalan süre. Dokununca günün
 * meydan okuması alttan açılır: modlar orada seçilir (DailySheet).
 */
export function DailyEntry({ status, onOpen, variant = "inline" }: { status: DailyStatus | null; onOpen: () => void; variant?: "inline" | "dock" }) {
  const { home, dailySheet } = messages();
  const { done, total, streak } = dailyProgress(status);
  const msLeft = useNextDailyCountdown();
  const isAllDone = done === total;
  const subtitle = [isAllDone ? home.dailyAllDone : home.dailyNote(done, total), streak > 0 ? `🔥 ${streak}` : null, msLeft !== null ? dailySheet.nextIn(hoursMinutes(msLeft)) : null]
    .filter(Boolean)
    .join(" · ");

  // Sabit şerit (dikey telefon) açık sayfanın üst kenarı gibidir: yalnızca üst köşeleri yuvarlak, ekranın alt kenarına yapışık,
  // üstünde tutamaç çizgisi. Akıştaki şerit eskisi gibi basılabilir bir tuştur.
  const isDock = variant === "dock";
  // Oynanmamış mod varken şerit nefes alır ("seni bekleyen bir şey var"); beşi de bitince durur. Oyna'dan yarım tur geç başlar ki ikisi
  // aynı anda atıp dikkat için yarışmasın. Akıştaki şerit büyür (daily-breathe); ekranın iki kenarına yapışık alt şerit büyürse kenarlardan
  // taşar, o yüzden orada yalnızca parlaklığı atar (daily-glow).
  const breathing = isAllDone ? "" : isDock ? "daily-glow" : "daily-breathe";
  const tone = isAllDone ? "border-emerald-200/70 bg-emerald-600 [--press-edge:#047857]" : "border-fuchsia-300/50 bg-fuchsia-700 [--press-edge:#701a75]";
  return (
    <button
      aria-label={home.dailyAria(done, total, streak)}
      className={`relative flex w-full min-w-0 cursor-pointer items-center gap-3 text-left text-white focus-visible:ring-4 focus-visible:ring-white/50 focus-visible:outline-none ${
        isDock
          ? `flex-col rounded-t-3xl border-2 border-b-0 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgb(0_0_0/0.35)] ${tone} ${breathing}`
          : `press press-sm rounded-2xl border-2 px-4 py-3 short:py-2 lg:gap-4 lg:rounded-3xl lg:px-6 lg:py-4 ${tone} ${breathing}`
      }`}
      onClick={onOpen}
      type="button"
    >
      {isDock && <span aria-hidden="true" className="h-1.5 w-10 shrink-0 rounded-full bg-white/40" />}
      <span className="flex w-full min-w-0 items-center gap-3">
      <svg aria-hidden="true" className="h-7 w-7 shrink-0 short:h-5 short:w-5 lg:h-9 lg:w-9" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24">
        <rect height="16" rx="2.5" width="18" x="3" y="5" />
        <path d="M3 10h18M8 3v4M16 3v4" />
        <path d="m9 15 2 2 4-4" />
      </svg>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-display text-base leading-tight font-bold short:text-sm lg:text-xl">{dailySheet.title}</span>
        <span className="max-w-full truncate text-[11px] font-semibold tabular-nums opacity-85 short:hidden lg:text-sm">{subtitle}</span>
      </span>
      <svg aria-hidden="true" className="h-5 w-5 shrink-0 opacity-80 lg:h-6 lg:w-6" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
        <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      </span>
    </button>
  );
}

/**
 * Dikey telefonda günlük girişinin sabit şeridi: ekranın altına yapışık, tam genişlikte, açık sayfanın kapalı başlığı gibi.
 * Yalnızca ana ekranda çizilir (IntroScreen), ayar ve oyun ekranlarında değil. Geniş ve yatay ekranda gizlidir.
 */
export function DailyDock({ status, onOpen }: { status: DailyStatus | null; onOpen: () => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 hidden portrait-phone:block">
      <div className="pointer-events-auto">
        <DailyEntry onOpen={onOpen} status={status} variant="dock" />
      </div>
    </div>
  );
}
