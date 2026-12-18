/**
 * Ana ekranın canlı haritasının sırası (app/components/intro/LiveMap.tsx): her turda hangi parçaların hangi sırayla yeşile
 * döneceği. Küçük parçalar (Malta, Vatikan) ekranda görünmez; parçalar büyüklüğe göre seçilir. Sıra her açılışta aynıdır
 * (sabit tohumlu karıştırma): sunucuda ve tarayıcıda, testte de aynı sonuç.
 */

export const LIVE_LOOPS = 3;
export const LIVE_PIECES_PER_LOOP = 10;
/** Seçilecek havuz: en büyük bu kadar parça (dünyada 179 ülkeden 60'ı). */
const POOL = 60;

/** Küçük, tekrarlanabilir rastgele sayı üreteci (mulberry32). */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Her tur için yeşile dönecek parçalar, sırayla. Turlar birbirinden farklıdır; bir turda bir parça bir kez geçer. */
export function livePieces(pieces: { id: string; size: number }[]): string[][] {
  const pool = [...pieces].sort((a, b) => b.size - a.size || a.id.localeCompare(b.id)).slice(0, POOL).map((piece) => piece.id);
  const count = Math.min(LIVE_PIECES_PER_LOOP, Math.max(1, Math.floor(pool.length * 0.7)));
  return Array.from({ length: LIVE_LOOPS }, (_, loop) => {
    const random = seeded(loop + 1);
    const order = [...pool];
    for (let index = order.length - 1; index > 0; index -= 1) {
      const other = Math.floor(random() * (index + 1));
      [order[index], order[other]] = [order[other], order[index]];
    }
    return order.slice(0, count);
  });
}
