"use client";

import { useEffect, useRef, useState } from "react";
import { type GameMode, LOCATION_SELECTOR, locationIdOf, locationName, normalizeLocationId } from "@/lib/game";
import { useMapMarkup } from "@/lib/hooks/useMapMarkup";
import { livePieces, LIVE_LOOPS } from "@/lib/live-map";

/** Bir parçanın yeşile dönüşü ile sonraki arasındaki süre; turun sonunda harita bir an dolu kalır, sonra temizlenir. */
const STEP_MS = 650;
const HOLD_MS = 1600;

/** Çipin yeri: parçanın üst kenarının ortası, kutunun içinde kalacak şekilde (kenardaki parçada çip dışarı taşmasın). */
function chipPlace(container: HTMLElement, elements: SVGGraphicsElement[]): { x: number; y: number } {
  const box = container.getBoundingClientRect();
  const rects = elements.map((element) => element.getBoundingClientRect());
  if (!rects.length) return { x: box.width / 2, y: 0 };
  const left = Math.min(...rects.map((rect) => rect.left));
  const right = Math.max(...rects.map((rect) => rect.right));
  const top = Math.min(...rects.map((rect) => rect.top));
  const margin = Math.min(80, box.width / 2);
  return {
    x: Math.min(Math.max((left + right) / 2 - box.left, margin), box.width - margin),
    y: Math.max(top - box.top - 4, 30),
  };
}

/**
 * Ana ekranın canlı haritası: ev ülkesinin haritasında (ülke yoksa dünya) parçalar sırayla yeşile döner ve yerine oturur,
 * parçanın hemen üstünde beliren çip adını söyler ("✓ Konya"). Oyunu açan kişi ilk bakışta ne oynayacağını görür. Birkaç turdan sonra
 * dolu hâliyle durur; hareket azaltma açıksa hiç oynamaz, ilk turun dolu hâli gösterilir. Süstür: ekran okuyucudan
 * gizli, dokunmayı almaz (altındaki sayfa kaydırılabilir).
 */
export function LiveMap({ map, paused = false }: { map: GameMode; paused?: boolean }) {
  const { mapMarkup } = useMapMarkup(map);
  const ref = useRef<HTMLDivElement>(null);
  const [chip, setChip] = useState<{ name: string; key: number; x: number; y: number } | null>(null);

  useEffect(() => {
    const container = ref.current;
    if (!container || !mapMarkup || paused) return;
    const elementsById = new Map<string, SVGGraphicsElement[]>();
    const sizes = new Map<string, number>();
    container.querySelectorAll<SVGGraphicsElement>(LOCATION_SELECTOR[map]).forEach((element) => {
      const id = normalizeLocationId(map, locationIdOf(element, map) ?? "");
      if (!id) return;
      elementsById.set(id, [...(elementsById.get(id) ?? []), element]);
      const { width, height } = element.getBBox();
      sizes.set(id, (sizes.get(id) ?? 0) + width * height);
    });
    const loops = livePieces([...sizes.entries()].map(([id, size]) => ({ id, size })));
    const paint = (ids: string[]) => {
      const lit = new Set(ids);
      elementsById.forEach((elements, id) => elements.forEach((element) => element.classList.toggle("map-correct", lit.has(id))));
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      paint(loops[0]);
      return;
    }

    let loop = 0;
    let step = 0;
    let timer = 0;
    const tick = () => {
      const pieces = loops[loop];
      if (step < pieces.length) {
        const id = pieces[step];
        // Yeni parça komşularının üstünde büyüsün diye grubun sonuna taşınır (GameMap gibi).
        elementsById.get(id)?.forEach((element) => element.parentNode?.appendChild(element));
        paint(pieces.slice(0, step + 1));
        setChip({ name: locationName(map, id), key: loop * 100 + step, ...chipPlace(container, elementsById.get(id) ?? []) });
        step += 1;
        timer = window.setTimeout(tick, STEP_MS);
        return;
      }
      if (loop >= LIVE_LOOPS - 1) return;
      timer = window.setTimeout(() => {
        loop += 1;
        step = 0;
        paint([]);
        setChip(null);
        timer = window.setTimeout(tick, STEP_MS);
      }, HOLD_MS);
    };
    timer = window.setTimeout(tick, STEP_MS);
    return () => window.clearTimeout(timer);
  }, [map, mapMarkup, paused]);

  return (
    <div aria-hidden="true" className="pointer-events-none relative h-full w-full">
      {mapMarkup && <div className="map live-map h-full w-full" dangerouslySetInnerHTML={{ __html: mapMarkup }} ref={ref} />}
      {chip && (
        <span
          className="live-chip absolute rounded-full bg-emerald-500 px-3 py-1 font-display text-sm font-bold whitespace-nowrap text-white shadow-lg lg:text-lg"
          key={chip.key}
          style={{ left: chip.x, top: chip.y }}
        >
          ✓ {chip.name}
        </span>
      )}
    </div>
  );
}
