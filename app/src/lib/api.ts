import type { Journey } from './types';

const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '';
const TOKEN = (import.meta.env.VITE_API_TOKEN as string | undefined) ?? '';

function headers(): Record<string, string> {
  return {
    'content-type': 'application/json',
    authorization: `Bearer ${TOKEN}`,
  };
}

export function isApiConfigured(): boolean {
  return Boolean(BASE && TOKEN);
}

export async function pushJourney(j: Journey): Promise<void> {
  if (!isApiConfigured()) return;
  const res = await fetch(`${BASE}/journeys/${encodeURIComponent(j.id)}`, {
    method: 'PUT',
    headers: headers(),
    body: JSON.stringify({
      startedAt: new Date(j.startedAt).toISOString(),
      endedAt: new Date(j.endedAt).toISOString(),
      startLat: j.startLat,
      startLng: j.startLng,
      endLat: j.endLat,
      endLng: j.endLng,
      distanceM: j.distanceM,
      durationS: j.durationS,
      maxSpeedKmh: j.maxSpeedKmh,
      avgSpeedKmh: j.avgSpeedKmh,
      isWork: j.isWork,
      note: j.note,
      points: j.points,
    }),
  });
  if (!res.ok) throw new Error(`push failed: ${res.status}`);
}

export function exportUrl(fromIso: string, toIso: string, workOnly: boolean): string {
  const u = new URL(`${BASE}/journeys/export.csv`);
  u.searchParams.set('from', fromIso);
  u.searchParams.set('to', toIso);
  if (workOnly) u.searchParams.set('workOnly', 'true');
  return u.toString();
}

export async function fetchExport(fromIso: string, toIso: string, workOnly: boolean): Promise<string> {
  const res = await fetch(exportUrl(fromIso, toIso, workOnly), { headers: headers() });
  if (!res.ok) throw new Error(`export failed: ${res.status}`);
  return res.text();
}
