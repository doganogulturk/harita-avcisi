"use client";

import { type MouseEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { LOCATION_SELECTOR, locationIdOf, normalizeLocationId, type GameMode } from "@/lib/game";
import { blendView, type Box, type Frame, isSameView, placeView, toFrame, unionBox, wholeView } from "@/lib/guide-camera";
import { useMapMarkup } from "@/lib/hooks/useMapMarkup";
import { tappedPlace } from "@/lib/map-tap";
import { neighborIds } from "@/lib/neighbors";

/** Kameranın bir görünümden ötekine kayması. */
export const CAMERA_MS = 900;
/** Çip, şıklar ve harita arasındaki boşluk. */
const GAP_PX = 10;
/** Köşede bekleyen parmağın ucu alttan bu kadar yukarıdadır; elin kendisi şıkları örtmesin. */
const FINGER_PX = 54;
/** Bundan çok kayan parmak dokunma değil, kaydırmadır (sonraki ekrana geçiş). */
const TAP_SLOP_PX = 10;

/** Haritanın boyası; verilmeyen yerler kum renginde kalır. */
export type MapPaint = {
  marked?: string;
  correct?: string;
  incorrect?: string;
  /** Bu yerin komşuları kesik çizgiyle. */
  neighborsOf?: string;
  /** Tamamlama: bunların dışındaki her yer yerine oturmuş (açık yeşil). */
  empty?: string[];
  /** Düello: senin ve rakibin bulduğu yerler. */
  mine?: string[];
  theirs?: string[];
};

type Place = { elements: SVGGraphicsElement[]; box: Box; point: { x: number; y: number } | null };

/** Yerin asıl parçası: çok parçalı ülkede (ABD, Fransa) en büyük parça; uzak adalar haritayı uzaklaştırmasın. */
function mainPath(elements: SVGGraphicsElement[]): SVGGeometryElement | null {
  const paths = elements.flatMap((element) => (element instanceof SVGGeometryElement ? [element] : [...element.querySelectorAll<SVGGeometryElement>("path")]));
  let best: SVGGeometryElement | null = null;
  let bestArea = -1;
  for (const path of paths) {
    const { width, height } = path.getBBox();
    if (width * height > bestArea) [best, bestArea] = [path, width * height];
  }
  return best;
}

const GRID = 14;

/** Yerin içinde, ortasına yakın ve kenarından uzak bir nokta: parmak ve ad, hilal gibi illerde (Antalya) denize düşmesin. */
function innerPoint(path: SVGGeometryElement, box: Box): { x: number; y: number } {
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const probe = path.ownerSVGElement?.createSVGPoint();
  if (!probe) return center;
  const at = (column: number, row: number) => ({ x: box.x + (box.width * (column + 0.5)) / GRID, y: box.y + (box.height * (row + 0.5)) / GRID });
  const isInside = Array.from({ length: GRID }, (_, row) =>
    Array.from({ length: GRID }, (_, column) => {
      Object.assign(probe, at(column, row));
      return path.isPointInFill(probe);
    }),
  );
  let best = center;
  let bestScore = -Infinity;
  isInside.forEach((cells, row) =>
    cells.forEach((isIn, column) => {
      if (!isIn) return;
      let around = 0;
      for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) if (isInside[row + dy]?.[column + dx]) around += 1;
      const point = at(column, row);
      const distance = Math.hypot((point.x - center.x) / box.width, (point.y - center.y) / box.height);
      const score = around / 25 - distance;
      if (score > bestScore) [best, bestScore] = [point, score];
    }),
  );
  return best;
}

const viewBoxOf = (markup: string): Box => {
  const [x, y, width, height] = (/viewBox="([^"]+)"/.exec(markup)?.[1] ?? "0 0 1000 600").split(/[\s,]+/).map(Number);
  return { x, y, width, height };
};

const PAINT_CLASSES = ["map-marked", "map-correct", "map-incorrect", "map-neighbor", "guide-placed", "guide-mine", "guide-theirs"];

/**
 * Tanıtımın haritası: oyunun haritası, renkleriyle; `focus` yerlerine yumuşakça yakınlaşır, `paint` ile boyanır.
 *
 * Üstündekiler (`children`) yerlerini öznitelikle söyler: `data-top` ve `data-bottom` haritanın üstünden ve altından yer
 * kaplar (soru çipi, şıklar), kamera boş kalan yere bakar. `data-at` bir yerin üstünde durur (parmak, "+1", ad); "corner" sağ
 * alt köşedir. `data-keep` olan, kutunun dışına taşmaz ve yerin üstünde durur (yanlış dokunulan küçük yer görünsün).
 */
export function GuideMap({
  map,
  focus,
  fill,
  paint,
  label,
  onTap,
  children,
  className = "",
}: {
  map: GameMode;
  /** Boşsa haritanın tamamı görünür. */
  focus: string[];
  fill?: number;
  paint: MapPaint;
  /** Dokunulan haritanın ekran okuyucudaki adı; yoksa harita süstür ve ekran okuyucudan gizlidir. */
  label?: string;
  onTap?: (id: string) => void;
  children?: ReactNode;
  className?: string;
}) {
  const { mapMarkup } = useMapMarkup(map);
  const frameRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const places = useRef<Map<string, Place>>(new Map());
  const view = useRef<Box | null>(null);
  const animation = useRef(0);
  const press = useRef<{ x: number; y: number; type: string } | null>(null);
  // Kutunun boyu değişince (ekran döndü, iPad penceresi) yeniden çizilir; kamera yeni kutuya göre hesaplanır.
  const [size, setSize] = useState("");

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver(() => setSize(`${frame.clientWidth}x${frame.clientHeight}`));
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  // Haritanın yerleri bir kez toplanır.
  useLayoutEffect(() => {
    places.current = new Map();
    view.current = null;
    if (!mapMarkup) return;
    mapRef.current?.querySelectorAll<SVGGraphicsElement>(LOCATION_SELECTOR[map]).forEach((element) => {
      const id = normalizeLocationId(map, locationIdOf(element, map) ?? "");
      const known = places.current.get(id);
      if (known) known.elements.push(element);
      else places.current.set(id, { elements: [element], box: { x: 0, y: 0, width: 0, height: 0 }, point: null });
    });
    places.current.forEach((place) => {
      const path = mainPath(place.elements);
      if (path) place.box = path.getBBox();
    });
    return () => cancelAnimationFrame(animation.current);
  }, [map, mapMarkup]);

  const paintKey = JSON.stringify(paint);
  useLayoutEffect(() => {
    const wanted = JSON.parse(paintKey) as MapPaint;
    const neighbors = new Set(wanted.neighborsOf ? neighborIds(map, wanted.neighborsOf) : []);
    const empty = wanted.empty && new Set(wanted.empty);
    const classOf = (id: string) => {
      if (id === wanted.correct) return "map-correct";
      if (id === wanted.incorrect) return "map-incorrect";
      if (id === wanted.marked) return "map-marked";
      if (neighbors.has(id)) return "map-neighbor";
      if (wanted.mine?.includes(id)) return "guide-mine";
      if (wanted.theirs?.includes(id)) return "guide-theirs";
      return empty && !empty.has(id) ? "guide-placed" : null;
    };
    places.current.forEach(({ elements }, id) => {
      const name = classOf(id);
      for (const element of elements) {
        // Boyanan yer komşularının altında kalmasın: SVG'de sonra çizilen üstte durur.
        const isRaised = name === "map-correct" || name === "map-marked" || name === "map-incorrect";
        if (isRaised && !element.classList.contains(name) && element.parentNode?.lastElementChild !== element) element.parentNode?.appendChild(element);
        for (const other of PAINT_CLASSES) element.classList.toggle(other, other === name);
      }
    });
  }, [map, mapMarkup, paintKey]);

  // Kamera ve üstündekilerin yeri. Her çizimde bakılır: şıklar belirince boş alan küçülür, kamera ona uyar.
  useLayoutEffect(() => {
    const frameElement = frameRef.current;
    const svg = mapRef.current?.querySelector("svg");
    if (!frameElement || !svg || !mapMarkup || frameElement.clientWidth === 0) return;
    const top = frameElement.querySelector<HTMLElement>("[data-top]");
    const bottom = frameElement.querySelector<HTMLElement>("[data-bottom]");
    const frame: Frame = {
      width: frameElement.clientWidth,
      height: frameElement.clientHeight,
      top: top ? top.offsetTop + top.offsetHeight + GAP_PX : GAP_PX,
      bottom: bottom ? frameElement.clientHeight - bottom.offsetTop + GAP_PX : GAP_PX,
    };
    const whole = viewBoxOf(mapMarkup);
    const target = unionBox(focus.flatMap((id) => places.current.get(id)?.box ?? []));
    const next = target ? placeView(target, whole, frame, fill) : wholeView(whole, frame);
    const draw = (box: Box) => svg.setAttribute("viewBox", `${box.x} ${box.y} ${box.width} ${box.height}`);

    const previous = view.current;
    if (!isSameView(previous, next)) {
      cancelAnimationFrame(animation.current);
      view.current = next;
      const isSameShape = previous !== null && Math.abs(previous.width / previous.height - next.width / next.height) < 0.01;
      if (!previous || !isSameShape || window.matchMedia("(prefers-reduced-motion: reduce)").matches) draw(next);
      else {
        const drawn = svg.getAttribute("viewBox")?.split(" ").map(Number) ?? [];
        const from = drawn.length === 4 ? { x: drawn[0], y: drawn[1], width: drawn[2], height: drawn[3] } : previous;
        const startedAt = performance.now();
        const step = (now: number) => {
          const progress = Math.min(1, Math.max(0, (now - startedAt) / CAMERA_MS));
          draw(blendView(from, next, progress));
          if (progress < 1) animation.current = requestAnimationFrame(step);
        };
        animation.current = requestAnimationFrame(step);
      }
    }

    frameElement.querySelectorAll<HTMLElement>("[data-at]").forEach((element) => {
      const id = element.dataset.at ?? "";
      if (id === "corner") {
        element.style.left = `${frame.width * 0.86}px`;
        element.style.top = `${frame.height - frame.bottom - FINGER_PX}px`;
        return;
      }
      const place = places.current.get(id);
      if (!place) return;
      const path = place.point ? null : mainPath(place.elements);
      place.point ??= path ? innerPoint(path, place.box) : { x: place.box.x, y: place.box.y };
      const spot = toFrame(place.point, next, frame);
      if (element.dataset.keep !== undefined) {
        const half = element.offsetWidth / 2 + GAP_PX;
        const above = toFrame({ x: place.box.x, y: place.box.y }, next, frame).y - element.offsetHeight / 2 - 4;
        element.style.left = `${Math.max(half, Math.min(frame.width - half, spot.x))}px`;
        element.style.top = `${Math.max(frame.top + element.offsetHeight / 2, above)}px`;
        return;
      }
      element.style.left = `${spot.x}px`;
      element.style.top = `${spot.y}px`;
    });
  });

  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    const start = press.current;
    press.current = null;
    if (!onTap || (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_SLOP_PX)) return;
    // Farede yalnızca tıklanan yer; parmakta küçük yerler için dokunma payı var (oyundaki gibi).
    const place =
      start?.type === "touch" || start?.type === "pen"
        ? tappedPlace(event.currentTarget, LOCATION_SELECTOR[map], event.clientX, event.clientY)
        : (event.target as Element).closest<SVGElement>(LOCATION_SELECTOR[map]);
    const id = locationIdOf(place, map);
    if (id) onTap(normalizeLocationId(map, id));
  };

  return (
    <div className={`map-sea relative min-h-0 min-w-0 overflow-hidden rounded-3xl [container-type:inline-size] lg:rounded-[2rem] ${className}`} data-size={size} ref={frameRef}>
      {mapMarkup && (
        <div
          aria-hidden={label ? undefined : true}
          aria-label={label}
          className={`map absolute inset-0 transition-opacity duration-500 ${onTap ? "" : "pointer-events-none"}`}
          dangerouslySetInnerHTML={{ __html: mapMarkup }}
          inert={!onTap}
          key={map}
          onClick={handleClick}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            const id = locationIdOf((event.target as Element).closest<SVGElement>(LOCATION_SELECTOR[map]), map);
            if (!id || !onTap) return;
            event.preventDefault();
            onTap(normalizeLocationId(map, id));
          }}
          onPointerDown={(event) => (press.current = { x: event.clientX, y: event.clientY, type: event.pointerType })}
          ref={mapRef}
          role={label ? "group" : undefined}
        />
      )}
      {children}
    </div>
  );
}
