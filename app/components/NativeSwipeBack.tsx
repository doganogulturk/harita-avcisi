"use client";

import { Capacitor } from "@capacitor/core";
import { useEffect, useRef } from "react";
import { tick } from "@/lib/haptics";
import { isSwipeBackBlocked, runBackHandler } from "@/lib/hooks/useBackHandler";
import { moveSwipe, startSwipe, type SwipeTrack, swipeProgress } from "@/lib/swipe-back";

/** Geri: önce açık pencere ya da ekran karşılar (Android'in geri tuşuyla aynı kayıtlar), yoksa geçmişte geri gidilir. */
function goBack() {
  if (runBackHandler()) return;
  if (window.history.length > 1) window.history.back();
}

/**
 * iOS uygulamasında ekranın sol kenarından sağa kaydırınca geri gider (lib/swipe-back.ts). Parmak çekildikçe kenardan
 * bir ok çıkar; eşik geçilince ok dolar ve hafif bir titreşim olur, bırakınca geri gidilir. Açık turda ve yarım kalmış
 * haritada kapalıdır (useSwipeBackBlock). Sitede ve Android'de hiçbir şey yapmaz: tarayıcının ve Android'in kendi geri
 * hareketi var.
 */
export function NativeSwipeBack() {
  const arrowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (Capacitor.getPlatform() !== "ios") return;
    let track: SwipeTrack | null = null;
    let isArmed = false;

    const draw = (progress: number, y: number) => {
      const arrow = arrowRef.current;
      if (!arrow) return;
      arrow.style.top = `${y}px`;
      arrow.style.opacity = String(Math.min(1, progress * 1.5));
      arrow.style.transform = `translate(${-100 + progress * 130}%, -50%) scale(${isArmed ? 1.08 : 1})`;
      arrow.dataset.armed = String(isArmed);
    };
    const hide = () => {
      const arrow = arrowRef.current;
      if (!arrow) return;
      arrow.style.opacity = "0";
      arrow.style.transform = "translate(-100%, -50%)";
    };

    const onStart = (event: TouchEvent) => {
      track = null;
      isArmed = false;
      if (event.touches.length !== 1 || isSwipeBackBlocked()) return;
      const touch = event.touches[0];
      track = startSwipe(touch.clientX, touch.clientY);
    };
    const onMove = (event: TouchEvent) => {
      if (!track) return;
      const touch = event.touches[0];
      const state = moveSwipe(track, touch.clientX, touch.clientY);
      if (state === "cancelled") {
        track = null;
        hide();
        return;
      }
      if (state !== "active") return;
      // Hareket bizim: sayfa kaymasın, altındaki öğe sürüklenmesin.
      event.preventDefault();
      const progress = swipeProgress(track, touch.clientX);
      if (progress >= 1 && !isArmed) tick();
      isArmed = progress >= 1;
      draw(progress, touch.clientY);
    };
    const onEnd = () => {
      if (track?.state === "active" && isArmed) goBack();
      track = null;
      isArmed = false;
      hide();
    };
    const onCancel = () => {
      track = null;
      isArmed = false;
      hide();
    };

    window.addEventListener("touchstart", onStart, { capture: true, passive: true });
    window.addEventListener("touchmove", onMove, { capture: true, passive: false });
    window.addEventListener("touchend", onEnd, { capture: true });
    window.addEventListener("touchcancel", onCancel, { capture: true });
    return () => {
      window.removeEventListener("touchstart", onStart, { capture: true });
      window.removeEventListener("touchmove", onMove, { capture: true });
      window.removeEventListener("touchend", onEnd, { capture: true });
      window.removeEventListener("touchcancel", onCancel, { capture: true });
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed left-0 z-[100] flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-slate-700 opacity-0 shadow-lg transition-[background-color,color] duration-150 data-[armed=true]:bg-cyan-500 data-[armed=true]:text-white"
      ref={arrowRef}
      style={{ top: "50%", transform: "translate(-100%, -50%)" }}
    >
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
        <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
