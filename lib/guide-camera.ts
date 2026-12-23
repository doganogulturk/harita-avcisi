/**
 * Tanıtım haritasının kamerası (app/components/intro/guide/GuideMap.tsx): haritanın hangi parçasının görüneceği. Kutu her ekranda
 * başka boydadır (dikey telefon, yatay telefon, iPad); soru çipi ve şıklar üstünden ve altından yer kaplar. Yer hep o ikisinin
 * arasında kalan boşlukta durur.
 */
export type Box = { x: number; y: number; width: number; height: number };
/** Haritanın durduğu kutu (px) ve üstünde, altında örtülen şeritler. */
export type Frame = { width: number; height: number; top: number; bottom: number };

/** Yerin, boş alanın en çok bu kadarını kaplaması istenir. */
const FILL = 0.42;
/** Bütün haritaya göre en çok bu kadar yakınlaşılır: oyuncu ülkenin neresine baktığını tanısın. */
const MAX_ZOOM = 3.4;
/** Ama yer parmakla dokunulamayacak kadar küçük kalacaksa (dünya haritasında İtalya) daha da yakınlaşılır. */
const MIN_PLACE_PX = 58;
/** Kamera yerden ülkenin ortasına doğru en çok bu kadar kayar (boş alanın oranı); kıyıdaki yerin yanı deniz kalmasın. */
const DRIFT = 0.16;

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

export function unionBox(boxes: Box[]): Box | null {
  if (boxes.length === 0) return null;
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((box) => box.x + box.width)) - x,
    height: Math.max(...boxes.map((box) => box.y + box.height)) - y,
  };
}

/** Kutunun oranında bir viewBox: `center` boş alanın ortasına gelir, bir harita birimi `scale` piksel olur. */
function viewOf(center: { x: number; y: number }, scale: number, frame: Frame): Box {
  const free = frame.height - frame.top - frame.bottom;
  return {
    x: center.x - frame.width / 2 / scale,
    y: center.y - (frame.top + free / 2) / scale,
    width: frame.width / scale,
    height: frame.height / scale,
  };
}

const freeHeight = (frame: Frame) => Math.max(1, frame.height - frame.top - frame.bottom);
const centerOf = (box: Box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
const wholeScale = (map: Box, frame: Frame) => Math.min(frame.width / map.width, freeHeight(frame) / map.height) * 0.95;

/** Haritanın tamamı. */
export function wholeView(map: Box, frame: Frame): Box {
  return viewOf(centerOf(map), wholeScale(map, frame), frame);
}

/** Yere yakınlaşmış görünüm. `fill`: yerin boş alanda kaplayacağı en büyük oran (iki yer birden gösterilirken büyütülür). */
export function placeView(place: Box, map: Box, frame: Frame, fill = FILL): Box {
  const free = freeHeight(frame);
  const whole = wholeScale(map, frame);
  const wanted = Math.min((frame.width * fill) / place.width, (free * fill) / place.height);
  const needed = (MIN_PLACE_PX * (fill / FILL)) / Math.sqrt(place.width * place.height);
  const scale = Math.max(whole, Math.min(wanted, Math.max(whole * MAX_ZOOM, needed)));
  const target = centerOf(place);
  const middle = centerOf(map);
  return viewOf(
    {
      x: target.x + clamp(middle.x - target.x, (frame.width * DRIFT) / scale),
      y: target.y + clamp(middle.y - target.y, (free * DRIFT) / scale),
    },
    scale,
    frame,
  );
}

/** Harita noktasının kutudaki yeri (px). */
export function toFrame(point: { x: number; y: number }, view: Box, frame: Frame): { x: number; y: number } {
  return { x: ((point.x - view.x) / view.width) * frame.width, y: ((point.y - view.y) / view.height) * frame.height };
}

/** İki görünüm arasındaki kare; `progress` 0–1, giriş ve çıkışı yumuşak. */
export function blendView(from: Box, to: Box, progress: number): Box {
  const eased = progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
  const mix = (first: number, second: number) => first + (second - first) * eased;
  return { x: mix(from.x, to.x), y: mix(from.y, to.y), width: mix(from.width, to.width), height: mix(from.height, to.height) };
}

export const isSameView = (first: Box | null, second: Box) =>
  first !== null && (["x", "y", "width", "height"] as const).every((key) => Math.abs(first[key] - second[key]) < second.width / 1000);
