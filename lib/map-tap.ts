/**
 * Haritada parmakla dokunma payı. Fare ve klavye için kullanılmaz; onların ıskalaması bilinçlidir.
 *
 * 1. Dokunulan nokta boşsa (deniz, oynanmayan yer) yakındaki yer seçilir: Malta, Singapur.
 * 2. Dokunulan yerin hemen yanında ondan çok daha küçük bir yer varsa küçük olan seçilir: Kilis, Yalova, Lesotho. Pay, büyük yerin
 *    kendi boyuyla sınırlıdır ki onun da dokunulacak alanı kalsın.
 *
 * Pay sorudan ve doğru cevaptan habersizdir; her yere aynı uygulanır, ipucu vermez.
 */

type Size = { width: number; height: number };

/** Boşluğa dokunuşta yakındaki yerin arandığı en büyük uzaklık. */
const MISS_RADIUS_PX = 16;
/** Küçük yerin sınırının dışına taşan payın üst sınırı. */
const SMALL_RADIUS_PX = 6;
/** Payın, dokunulan büyük yerin kısa kenarına oranı. */
const SMALL_RADIUS_RATIO = 0.15;
/** Ekrandaki boyu (kenarların geometrik ortalaması) bundan küçük yer zor dokunulur sayılır. */
const SMALL_PLACE_PX = 18;
/** Küçük yer, dokunulan yerin en çok bu kadarı olmalı (alan). */
const SMALL_AREA_RATIO = 0.35;
const RADIUS_STEP_PX = 1.5;
const DIRECTIONS = 16;

export function smallNeighborRadius(tapped: Size): number {
  return Math.min(SMALL_RADIUS_PX, Math.min(tapped.width, tapped.height) * SMALL_RADIUS_RATIO);
}

export function isSmallNeighbor(tapped: Size, neighbor: Size): boolean {
  const area = neighbor.width * neighbor.height;
  return Math.sqrt(area) < SMALL_PLACE_PX && area <= tapped.width * tapped.height * SMALL_AREA_RATIO;
}

/** Noktanın çevresinde, içten dışa doğru, koşula uyan ilk yer. */
export function nearestAround<T>(x: number, y: number, maxRadius: number, at: (x: number, y: number) => T | undefined): T | undefined {
  for (let radius = RADIUS_STEP_PX; radius <= maxRadius; radius += RADIUS_STEP_PX) {
    for (let step = 0; step < DIRECTIONS; step += 1) {
      const angle = (step / DIRECTIONS) * 2 * Math.PI;
      const found = at(x + radius * Math.cos(angle), y + radius * Math.sin(angle));
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

/**
 * Dokunuşun seçtiği yer. `selector` seçilebilen yerleri tanımlar; stilinde dokunulmaz olanlar (pointer-events: none)
 * kendiliğinden elenir.
 */
export function tappedPlace(container: Element, selector: string, x: number, y: number): SVGElement | undefined {
  const at = (pointX: number, pointY: number) => {
    const place = document.elementFromPoint(pointX, pointY)?.closest<SVGElement>(selector);
    return place && container.contains(place) ? place : undefined;
  };
  const tapped = at(x, y);
  if (!tapped) return nearestAround(x, y, MISS_RADIUS_PX, at);
  const size = tapped.getBoundingClientRect();
  const small = nearestAround(x, y, smallNeighborRadius(size), (pointX, pointY) => {
    const place = at(pointX, pointY);
    return place && place !== tapped && isSmallNeighbor(size, place.getBoundingClientRect()) ? place : undefined;
  });
  return small ?? tapped;
}
