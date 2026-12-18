/**
 * iOS uygulamasında ekranın sol kenarından sağa kaydırınca geri gitme (app/components/NativeSwipeBack.tsx). iOS'un kendi
 * geri hareketi çalışmaz: oyun ekranları adres değiştirmeden açılır, WebView'in geçmişinde onlar yoktur. Hareket burada
 * tanınır; ne olacağına Android'in geri tuşuyla aynı kayıtlar karar verir (lib/hooks/useBackHandler.ts).
 *
 * Hareket kenardan başlamalı, yatay olmalı ve yeterince uzun sürmeli; dikey kaydırma (liste) ve kenara yakın dokunuşlar
 * (tuş) geri götürmez. Parmak eşiği geçip geri dönerse iptal olur, iOS'taki gibi.
 */

/** Hareketin başlayabileceği kenar şeridi (CSS piksel). */
export const SWIPE_EDGE = 24;
/** Bu kadar sağa çekilince bırakmak geri götürür. */
export const SWIPE_TRIGGER = 80;
/** Yön bu kadar hareketten sonra belli olur. */
const SWIPE_SLOP = 10;

export type SwipeTrack = { startX: number; startY: number; state: "pending" | "active" | "cancelled" };

/** Dokunuş kenar şeridinde başladıysa izlemeye başlar. */
export function startSwipe(x: number, y: number): SwipeTrack | null {
  return x <= SWIPE_EDGE ? { startX: x, startY: y, state: "pending" } : null;
}

/** Parmak hareket etti: yön belli olunca hareket ya etkin (yatay, sağa) ya iptal (dikey ya da sola) olur. */
export function moveSwipe(track: SwipeTrack, x: number, y: number): SwipeTrack["state"] {
  if (track.state !== "pending") return track.state;
  const dx = x - track.startX;
  const dy = Math.abs(y - track.startY);
  if (dy > SWIPE_SLOP && dy >= dx) track.state = "cancelled";
  else if (dx > SWIPE_SLOP && dx > dy * 1.5) track.state = "active";
  else if (dx < -SWIPE_SLOP) track.state = "cancelled";
  return track.state;
}

/** Eşiğe ne kadar yaklaşıldı: 0 (başlangıç) – 1 (bırakınca geri). */
export function swipeProgress(track: SwipeTrack, x: number): number {
  return Math.min(1, Math.max(0, (x - track.startX) / SWIPE_TRIGGER));
}
