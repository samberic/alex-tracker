import { useMemo, useState } from 'react';
import { exportUrl, fetchExport, isApiConfigured } from '../lib/api';
import { getJourneys } from '../lib/storage';

function toIso(d: string, end = false): string {
  const dt = new Date(d);
  if (end) dt.setHours(23, 59, 59, 999);
  return dt.toISOString();
}

function todayMinus(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export default function Export() {
  const [from, setFrom] = useState(todayMinus(30));
  const [to, setTo] = useState(todayMinus(0));
  const [workOnly, setWorkOnly] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const url = useMemo(
    () => (isApiConfigured() ? exportUrl(toIso(from), toIso(to, true), workOnly) : null),
    [from, to, workOnly]
  );

  const downloadServer = async () => {
    setBusy(true);
    setError(null);
    try {
      const csv = await fetchExport(toIso(from), toIso(to, true), workOnly);
      triggerDownload('journeys.csv', csv, 'text/csv');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const downloadLocal = async () => {
    const all = await getJourneys();
    const fromMs = new Date(toIso(from)).getTime();
    const toMs = new Date(toIso(to, true)).getTime();
    const rows = all
      .filter((j) => j.startedAt >= fromMs && j.startedAt <= toMs && (!workOnly || j.isWork))
      .sort((a, b) => a.startedAt - b.startedAt);
    triggerDownload('journeys-local.json', JSON.stringify(rows, null, 2), 'application/json');
  };

  return (
    <>
      <h1>Export</h1>

      <div className="card">
        <label className="label">From</label>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <label className="label" style={{ marginTop: 12 }}>To</label>
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <label className="row" style={{ marginTop: 12 }}>
          <input type="checkbox" checked={workOnly} onChange={(e) => setWorkOnly(e.target.checked)} style={{ width: 'auto' }} />
          <span>Work journeys only</span>
        </label>
      </div>

      <div className="card">
        <button onClick={downloadServer} disabled={!url || busy} style={{ width: '100%' }}>
          {busy ? 'Downloading…' : 'Download CSV (server)'}
        </button>
        {!url && <div className="muted" style={{ marginTop: 8 }}>API not configured — set VITE_API_URL & VITE_API_TOKEN.</div>}
        <button className="secondary" onClick={downloadLocal} style={{ width: '100%', marginTop: 8 }}>
          Download JSON (local cache)
        </button>
        {error && <div style={{ color: 'var(--bad)', marginTop: 8 }}>{error}</div>}
      </div>
    </>
  );
}

function triggerDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
