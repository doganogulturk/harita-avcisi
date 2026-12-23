import type { CSSProperties, ReactNode } from "react";

/** Metnin genişliği, yazı boyunun katı olarak; Japonca karakter Latin harfinin neredeyse iki katı yer kaplar. */
const textWidth = (text: string) => [...text].reduce((sum, char) => sum + (/[\u3000-\u9fff\uff00-\uffef]/.test(char) ? 1.04 : 0.64), 0);

/**
 * Yazı boyu: sınıfın verdiği `--size`, ama metinlerin en uzunu bir satıra sığmıyorsa kutuya göre küçülür. Kutu, en yakın
 * `container-type` öğesidir; `reserved` yazının yanındaki dolgu ve simge.
 */
export const fitText = (texts: string[], reserved: string): CSSProperties => ({ fontSize: `min(var(--size), calc((100cqw - ${reserved}) / ${Math.max(...texts.map(textWidth)).toFixed(2)}))` });

/**
 * Tanıtımın bir ekranı. Dikeyde alt alta: metin, görsel, (varsa) seçenekler, tuşlar. Yatayda (yatay telefon, iPad, masaüstü) görsel
 * solda bütün yüksekliği kaplar, ötekiler sağında. Metinler `texts` içinde birden çoksa üst üste durur ve yalnızca `current`
 * görünür: başlık değişince harita yerinden oynamaz.
 */
export function GuideSlide({ texts, current = 0, visual, choices, footer }: { texts: { title: string; body: string }[]; current?: number; visual: ReactNode; choices?: ReactNode; footer: ReactNode }) {
  return (
    <div className="guide-slide mx-auto h-full w-full max-w-7xl gap-3 px-4 pt-3 pb-4 short:gap-x-5 low:gap-2 low:pt-2 short:pt-1 short:pb-3 lg:gap-x-10 lg:gap-y-6 lg:px-8 lg:pt-5 lg:pb-8">
      <div aria-live="polite" className="grid [grid-area:text]">
        {texts.map((text, index) => (
          <div aria-hidden={index !== current} className={`col-start-1 row-start-1 ${index === current ? "" : "invisible"}`} key={text.title}>
            <h2 className="font-display text-[1.75rem] leading-tight font-bold text-balance text-white min-[24rem]:text-[2rem] low:text-2xl sm:text-4xl short:text-2xl lg:text-5xl">{text.title}</h2>
            <p className="mt-1 text-base leading-snug text-cyan-100 low:mt-0.5 low:text-[0.9375rem] sm:text-lg short:text-[0.9375rem] lg:mt-3 lg:text-xl">{text.body}</p>
          </div>
        ))}
      </div>
      <div className="grid min-h-0 min-w-0 [grid-area:visual]">{visual}</div>
      {choices && <div className="min-w-0 [grid-area:choices]">{choices}</div>}
      <div className="min-w-0 [grid-area:footer]">{footer}</div>
    </div>
  );
}

/** Sorunun çipi. Yazı bir satıra sığacak kadar küçülür: ülke adları ve diller çok farklı uzunlukta. */
export function QuestionPill({ text, tone = "ask", isHidden = false, isShaking = false }: { text: string; tone?: "ask" | "right" | "mine" | "theirs"; isHidden?: boolean; isShaking?: boolean }) {
  const tones = { ask: "bg-white text-[#0e4a6b]", right: "bg-emerald-700 text-white", mine: "bg-cyan-700 text-white", theirs: "bg-orange-700 text-white" };
  return (
    <div className={`pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center short:top-2 lg:top-5 ${isHidden ? "invisible" : "guide-pop"}`} data-top="">
      <span
        className={`rounded-full px-5 py-2 font-display leading-snug font-bold whitespace-nowrap shadow-lg shadow-sky-950/20 transition-colors [--size:1.5rem] low:py-1.5 low:[--size:1.25rem] short:px-4 short:py-1 short:[--size:1.125rem] lg:[--size:2rem] ${tones[tone]} ${isShaking ? "guide-shake" : ""}`}
        style={fitText([text], "4rem")}
      >
        {text}
      </span>
    </div>
  );
}

const HAND = "M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.5a6 6 0 0 1-4.7-2.3L4 15.5a1.5 1.5 0 0 1 2.3-1.9L9 16Z";

/** Haritaya dokunan parmak; ucu `at` yerindedir (GuideMap yerleştirir). */
export function Finger({ at, move }: { at: string; move: "tap" | "press" | "slide" }) {
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute z-20 ${move === "tap" ? "" : "transition-[left,top] duration-700 ease-out motion-reduce:transition-none"}`} data-at={at}>
      <svg
        className={`-mt-2.5 -ml-7 h-16 w-16 drop-shadow-lg transition-transform duration-150 ${move === "tap" ? "guide-tap" : move === "press" ? "scale-90" : ""}`}
        fill="#fff"
        stroke="#0b3a5b"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        viewBox="0 0 24 24"
      >
        <path d={HAND} />
      </svg>
    </span>
  );
}

const CONFETTI_COLORS = ["#fbbf24", "#34d399", "#67e8f9", "#fb7185", "#a78bfa", "#ffffff"];
const CONFETTI = Array.from({ length: 26 }, (_, index) => {
  const angle = (index / 26) * Math.PI * 2;
  const reach = 90 + ((index * 37) % 80);
  return {
    width: 6 + (index % 3) * 2,
    height: 10 - (index % 3) * 2,
    background: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
    animationDuration: `${900 + ((index * 53) % 500)}ms`,
    "--to-x": `${Math.round(Math.cos(angle) * reach)}px`,
    "--to-y": `${Math.round(Math.sin(angle) * reach + 50)}px`,
    "--turn": `${(index * 83) % 360}deg`,
  } as CSSProperties;
});

/** Doğru cevabın sevinci: yayılan halka, konfeti ve (varsa) "+1". Hareket azaltma açıksa çizilmez (CSS). */
export function Burst({ at, text }: { at?: string; text?: string }) {
  return (
    <span aria-hidden="true" className="guide-burst pointer-events-none absolute top-1/4 left-1/2 z-20" data-at={at}>
      {at && <span className="guide-ring absolute -top-24 -left-24 h-48 w-48 rounded-full border-[6px] border-white" />}
      {CONFETTI.map((style, index) => (
        <span className="guide-confetti absolute rounded-[2px]" key={index} style={style} />
      ))}
      {text && <span className="guide-plus absolute -translate-x-1/2 font-display text-5xl font-bold text-emerald-700 [text-shadow:2px_0_#fff,-2px_0_#fff,0_2px_#fff,0_-2px_#fff,0_4px_10px_rgb(11_58_91/0.3)]">{text}</span>}
    </span>
  );
}

export function NextButton({ label, onClick, className = "" }: { label: string; onClick: () => void; className?: string }) {
  return (
    <button
      className={`press flex min-w-0 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3.5 font-display text-xl leading-tight font-bold text-[#0b3a5b] [--press-edge:#8fb9cf] focus-visible:ring-4 focus-visible:ring-cyan-300 focus-visible:outline-none short:py-2.5 short:text-lg lg:py-5 lg:text-2xl ${className}`}
      onClick={onClick}
      type="button"
    >
      {label}
      <svg aria-hidden="true" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} viewBox="0 0 24 24">
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
    </button>
  );
}
