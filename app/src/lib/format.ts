export function fmtDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function fmtKm(metres: number): string {
  return `${(metres / 1000).toFixed(1)} km`;
}

export function fmtDateTime(ms: number): string {
  return new Date(ms).toLocaleString();
}

export function fmtDate(ms: number): string {
  return new Date(ms).toLocaleDateString();
}

export function fmtTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
