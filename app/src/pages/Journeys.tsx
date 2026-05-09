import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getJourneys } from '../lib/storage';
import type { Journey } from '../lib/types';
import { fmtDateTime, fmtDuration, fmtKm } from '../lib/format';

export default function Journeys() {
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [filter, setFilter] = useState<'all' | 'work'>('all');

  useEffect(() => {
    void getJourneys().then(setJourneys);
  }, []);

  const visible = journeys.filter((j) => filter === 'all' || j.isWork);

  return (
    <>
      <h1>Journeys</h1>
      <div className="row" style={{ marginBottom: 12 }}>
        <button className={filter === 'all' ? '' : 'secondary'} onClick={() => setFilter('all')}>All</button>
        <button className={filter === 'work' ? '' : 'secondary'} onClick={() => setFilter('work')}>Work only</button>
      </div>

      {visible.length === 0 && <p className="muted">No journeys yet.</p>}

      <div className="card" style={{ padding: 0 }}>
        {visible.map((j) => (
          <Link key={j.id} to={`/journey/${j.id}`} className="list-item">
            <div className="row between">
              <strong>{fmtDateTime(j.startedAt)}</strong>
              {j.isWork && <span className="pill work">Work</span>}
            </div>
            <div className="muted">
              {fmtKm(j.distanceM)} · {fmtDuration(j.durationS)} · avg {j.avgSpeedKmh.toFixed(0)} km/h
            </div>
            {j.note && <div className="muted" style={{ marginTop: 4 }}>{j.note}</div>}
          </Link>
        ))}
      </div>
    </>
  );
}
