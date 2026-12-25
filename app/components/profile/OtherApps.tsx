"use client";

import { Capacitor } from "@capacitor/core";
import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { OTHER_APP_SCENES } from "./OtherAppScenes";
import { PROFILE_CARD, PROFILE_EYEBROW } from "./PageParts";
import { messages, useLocale } from "@/lib/i18n";
import { APP_STORE_BADGE_HEIGHT, APP_STORE_BADGE_WIDTH, appStoreBadge, appStoreUrl, otherApps } from "@/lib/other-apps";

const noSubscription = () => () => {};
/** Uygulamalar yalnızca App Store'da; Android'de (uygulamada ve tarayıcıda) bölüm görünmez. */
const hasAppStore = () => Capacitor.getPlatform() !== "android" && !/android/i.test(navigator.userAgent);

/**
 * Profil'in altındaki "Diğer uygulamalarım": üstte simgeler, ortada seçilen uygulamadan küçük bir sahne, altta kısa
 * tanıtımı ve App Store rozeti. Uygulama simgeye dokunarak ya da sahneyi kaydırarak seçilir. Rozet tektir ve yerinde
 * durur, seçili uygulamanın sayfasını açar (Apple bir düzende tek rozet istiyor; lib/other-apps.ts).
 */
export function OtherApps() {
  const locale = useLocale();
  const isVisible = useSyncExternalStore(noSubscription, hasAppStore, () => false);
  const [selected, setSelected] = useState(0);
  const stripRef = useRef<HTMLDivElement>(null);
  // Seçim, sahneyi yalnızca parmakla (ya da tekerlekle) kaydırınca izler. Simgeye dokununca ve ekran dönünce şerit
  // kendiliğinden kayar; yoldaki sahneler seçimi değiştirmesin.
  const isSwipingRef = useRef(false);
  const text = messages().otherApps;
  const apps = otherApps(locale);
  const app = apps[selected] ?? apps[0];

  // Ekran dönünce ya da yazı boyutu değişince şeridin genişliği değişir; iOS sahneyi kendisi hizalamadığı için seçili
  // sahne yerine alınır.
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    let width = strip.clientWidth;
    const observer = new ResizeObserver(() => {
      if (strip.clientWidth === width) return;
      width = strip.clientWidth;
      isSwipingRef.current = false;
      strip.scrollLeft = selected * width;
    });
    observer.observe(strip);
    return () => observer.disconnect();
  }, [isVisible, selected]);

  if (!isVisible) return null;

  const select = (index: number) => {
    setSelected(index);
    isSwipingRef.current = false;
    const strip = stripRef.current;
    if (!strip) return;
    const left = index * strip.clientWidth;
    strip.scrollTo({ left, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  const followScroll = () => {
    const strip = stripRef.current;
    if (!isSwipingRef.current || !strip || strip.clientWidth === 0) return;
    const position = strip.scrollLeft / strip.clientWidth;
    setSelected(Math.min(apps.length - 1, Math.max(0, Math.round(position))));
  };

  const startSwipe = () => {
    isSwipingRef.current = true;
  };

  return (
    <section aria-labelledby="other-apps" className={`${PROFILE_CARD} p-0! overflow-hidden`}>
      <div className="px-5 pt-4 lg:px-6">
        <h2 className={PROFILE_EYEBROW} id="other-apps">
          {text.title}
        </h2>
        <p className="mt-1 text-sm text-cyan-100/70">{text.note}</p>
      </div>

      <div className="flex justify-around px-3 pt-3 pb-3 lg:px-4">
        {apps.map((item, index) => {
          const isSelected = item === app;
          return (
            <button
              aria-pressed={isSelected}
              className={`group flex w-20 min-w-0 flex-col items-center gap-2 rounded-xl py-1 text-center text-xs leading-4 font-semibold transition-colors focus-visible:outline-none ${isSelected ? "text-white" : "text-cyan-100/75 hover:text-white"}`}
              key={item.id}
              onClick={() => select(index)}
              type="button"
            >
              <Image
                alt=""
                className={`h-13 w-13 rounded-xl ring-offset-3 ring-offset-[#24506d] transition-shadow group-focus-visible:ring-2 group-focus-visible:ring-white ${isSelected ? "ring-2 ring-cyan-300" : "ring-0"}`}
                height={52}
                src={`/apps/${item.id}.png`}
                unoptimized
                width={52}
              />
              {text.apps[item.id].name}
            </button>
          );
        })}
      </div>

      {/* Sahneler süs: ekran okuyucu uygulamanın adını ve tanıtımını aşağıdan okur. */}
      <div
        aria-hidden="true"
        className="mx-5 flex h-37 snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-2xl select-none lg:mx-6 [&::-webkit-scrollbar]:hidden"
        onPointerDown={startSwipe}
        onScroll={followScroll}
        onWheel={startSwipe}
        ref={stripRef}
        tabIndex={-1}
      >
        {apps.map((item) => {
          const Scene = OTHER_APP_SCENES[item.id];
          return (
            <div className="h-full w-full shrink-0 snap-start overflow-hidden" key={item.id}>
              <Scene />
            </div>
          );
        })}
      </div>

      <div className="flex min-h-23 items-center justify-between gap-3 px-5 py-3.5 lg:px-6">
        <p aria-live="polite" className="min-w-0">
          <span className="block font-bold text-white">{text.apps[app.id].name}</span>
          <span className="block text-sm text-balance text-cyan-100/70">{text.apps[app.id].tagline}</span>
        </p>
        <a
          aria-label={text.openStore(text.apps[app.id].name)}
          className="shrink-0 rounded-lg focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none"
          href={appStoreUrl(app)}
          rel="noreferrer"
          target="_blank"
        >
          <Image alt="" height={APP_STORE_BADGE_HEIGHT} src={appStoreBadge(locale)} unoptimized width={APP_STORE_BADGE_WIDTH[locale]} />
        </a>
      </div>
    </section>
  );
}
