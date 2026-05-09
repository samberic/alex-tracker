const R = 6_371_000;

export function haversineM(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const s1 = Math.sin(dLat / 2) ** 2;
  const s2 = Math.sin(dLng / 2) ** 2;
  const a = s1 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * s2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export const msToKmh = (ms: number) => ms * 3.6;
