import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Journey } from '../lib/types';
import { getJourney, upsertJourney } from '../lib/storage';
import { pushJourney, isApiConfigured } from '../lib/api';
import { fmtDateTime, fmtDuration, fmtKm } from '../lib/format';

export default function JourneyDetail() {
  const { id = '' } = useParams();
  const [j, setJ] = useState<Journey | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getJourney(id).then((x) => setJ(x ?? null));
  }, [id]);

  if (!j) return <p className="muted">Journey not found.</p>;

  const update = (patch: Partial<Journey>) => setJ({ ...j, ...patch });

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await upsertJourney(j);
      if (isApiConfigured()) await pushJourney(j);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <h1>Journey</h1>

      <div className="card">
        <div><strong>{fmtDateTime(j.startedAt)}</strong></div>
        <div className="muted">→ {fmtDateTime(j.endedAt)}</div>
        <div className="muted" style={{ marginTop: 8 }}>
          {fmtKm(j.distanceM)} · {fmtDuration(j.durationS)} · avg {j.avgSpeedKmh.toFixed(0)} km/h · max {j.maxSpeedKmh.toFixed(0)} km/h
        </div>
      </div>

      <div className="card">
        <label className="row between" style={{ cursor: 'pointer' }}>
          <span><strong>Work journey</strong></span>
          <input
            type="checkbox"
            checked={j.isWork}
            onChange={(e) => update({ isWork: e.target.checked })}
            style={{ width: 'auto' }}
          />
        </label>

        <div style={{ marginTop: 12 }}>
          <span className="label">Note</span>
          <textarea
            value={j.note ?? ''}
            onChange={(e) => update({ note: e.target.value })}
            placeholder="Client visit, depot run, …"
          />
        </div>

        <button onClick={save} disabled={saving} style={{ marginTop: 12, width: '100%' }}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        {error && <div style={{ color: 'var(--bad)', marginTop: 8 }}>{error}</div>}
      </div>

      <div className="card">
        <h2>Route</h2>
        <div className="muted mono" style={{ fontSize: 12 }}>
          start {j.startLat.toFixed(5)}, {j.startLng.toFixed(5)}<br />
          end&nbsp;&nbsp; {j.endLat.toFixed(5)}, {j.endLng.toFixed(5)}<br />
          {j.points.length} points
        </div>
      </div>

      <div className="card">
        <Link to="/journeys" className="btn secondary" style={{ display: 'block', textAlign: 'center' }}>
          Back to list
        </Link>
      </div>
    </>
  );
}
