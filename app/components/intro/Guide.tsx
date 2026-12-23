"use client";

import { type PointerEvent, useEffect, useRef, useState } from "react";
import { useHomeCountry } from "@/lib/home-country";
import { BACK_PRIORITY, useBackHandler } from "@/lib/hooks/useBackHandler";
import { messages } from "@/lib/i18n";
import { Logo } from "../Logo";
import { GuideFriends } from "./guide/GuideFriends";
import { GuideStyles } from "./guide/GuideStyles";
import { GuideTap } from "./guide/GuideTap";

type GuideProps = {
  /** "Geç": tanıtım kapanır, ana ekran görünür. */
  onClose: () => void;
  /** Son ekrandaki OYNA: tanıtım kapanır, ana ekrandaki OYNA gibi Oyna'nın ayar ekranı açılır. */
  onPlay: () => void;
};

/** Parmağın yatayda bu kadar kayması bir sonraki / önceki ekrana geçirir. */
const SWIPE_THRESHOLD_PX = 50;

/**
 * İlk açılışta gösterilen tanıtım: izlenen değil, oynanan üç ekran. Haritada bul (oyuncu dokunur), dört soru biçimi, arkadaşlarla
 * düello. Ülke, oyuncunun ev ülkesidir; bilinmiyorsa dünya. Kaydırarak, oklarla ya da noktalarla gezilir; "Geç" her ekranda
 * durur. Giriş istenmez (düello ya da oda kurarken sorulur); yan çevirme ve yakınlaştırma ilk oyundan önce gösterilir (PlayTips).
 * Bilgi menüsündeki "Nasıl oynanır?" ile yeniden açılır.
 */
export function Guide({ onClose, onPlay }: GuideProps) {
  const { guide } = messages();
  const home = useHomeCountry();
  const map = home === "none" ? "world" : home;
  const [index, setIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const titles = [guide.tapTitle, guide.stylesTitle, guide.friendsTitle];
  const last = titles.length - 1;
  // Uzun "Geç" (Almanca Überspringen) dar telefonda logonun simgesinin yerini alır.
  const isSkipLong = guide.skip.length > 8;
  const goTo = (next: number) => setIndex(Math.max(0, Math.min(last, next)));
  useBackHandler(onClose, BACK_PRIORITY.dialog);

  // Odak tanıtıma geçer: klavye ve ekran okuyucu arkadaki ana ekranda kalmasın.
  useEffect(() => dialogRef.current?.focus({ preventScroll: true }), []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") setIndex((current) => Math.min(last, current + 1));
      if (event.key === "ArrowLeft") setIndex((current) => Math.max(0, current - 1));
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [last, onClose]);

  const endSwipe = (event: PointerEvent<HTMLDivElement>) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;
    const deltaX = event.clientX - start.x;
    if (Math.abs(deltaX) < SWIPE_THRESHOLD_PX || Math.abs(deltaX) < Math.abs(event.clientY - start.y)) return;
    goTo(index + (deltaX < 0 ? 1 : -1));
  };

  const slides = [
    <GuideTap isActive={index === 0} key="tap" map={map} onNext={() => goTo(1)} />,
    <GuideStyles isActive={index === 1} key="styles" map={map} onNext={() => goTo(2)} />,
    <GuideFriends isActive={index === 2} key="friends" onPlay={onPlay} />,
  ];

  return (
    <div aria-label={guide.dialog} aria-modal="true" className="safe-area sea-backdrop fixed inset-0 z-40 flex flex-col text-white outline-none" ref={dialogRef} role="dialog" tabIndex={-1}>
      <div aria-hidden="true" className="intro-backdrop pointer-events-none absolute inset-0" />
      {/* Noktalar üstte, "Geç"in yanında: alttaki yer oyunun tuşlarına kalır, yatay telefonda da harita küçülmez. */}
      <header
        className={`relative mx-auto flex w-full max-w-7xl shrink-0 items-center justify-between gap-3 px-4 pt-3 short:pt-2 lg:px-8 lg:pt-5 ${isSkipLong ? "max-[26rem]:gap-2 max-[26rem]:[&_.intro-lock]:hidden" : ""}`}
      >
        <Logo isHeading={false} onDark />
        <div className="flex shrink-0 items-center gap-3 max-[26rem]:gap-2 max-[22.5rem]:gap-1 lg:gap-6">
          <div className="flex items-center gap-2 max-[22.5rem]:gap-1.5">
            {titles.map((title, step) => (
              <button
                aria-current={step === index ? "step" : undefined}
                aria-label={guide.stepLabel(step + 1, title)}
                className={`hit-area h-2 rounded-full transition-all duration-300 focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none lg:h-2.5 ${step === index ? "w-6 bg-cyan-300 lg:w-8" : "w-2 bg-white/30 hover:bg-white/50 lg:w-2.5"}`}
                key={title}
                onClick={() => goTo(step)}
                type="button"
              />
            ))}
          </div>
          <button
            className="hit-area -mr-2 rounded-full px-2 py-1.5 text-base font-semibold text-cyan-100 max-[26rem]:text-sm max-[22.5rem]:text-[0.8125rem] transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none lg:text-lg"
            onClick={onClose}
            type="button"
          >
            {guide.skip}
          </button>
        </div>
      </header>

      <div
        className="relative min-h-0 flex-1 touch-pan-y overflow-hidden"
        onPointerCancel={() => (swipeStart.current = null)}
        onPointerDown={(event) => (swipeStart.current = { x: event.clientX, y: event.clientY })}
        onPointerUp={endSwipe}
      >
        <div className="flex h-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none" style={{ transform: `translateX(-${index * 100}%)` }}>
          {slides.map((slide, step) => (
            <section aria-hidden={step !== index} aria-label={guide.stepLabel(step + 1, titles[step])} aria-roledescription={guide.slide} className="h-full w-full shrink-0" inert={step !== index} key={slide.key}>
              {slide}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
