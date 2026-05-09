import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { tracker, type TrackerSnapshot } from '../lib/tracker';
import { getSettings, saveSettings } from '../lib/storage';
import { fmtKm } from '../lib/format';

const STATE_LABEL: Record<TrackerSnapshot['state'], string> = {
  idle: 'Idle',
  arming: 'Arming…',
  active: 'Recording journey',
  cooling: 'Stopping…',
};

export default function Home() {
  const [snap, setSnap] = useState<TrackerSnapshot>(tracker.snapshot());
  const [manual, setManual] = useState(false);

  useEffect(() => {
    void getSettings().then((s) => setManual(s.manualOverride));
    return tracker.onChange(setSnap);
  }, []);

  const toggleManual = async () => {
    const s = await getSettings();
    const next = !s.manualOverride;
    await saveSettings({ ...s, manualOverride: next });
    setManual(next);
    await tracker.refreshSettings();
  };

  return (
    <>
      <h1>alex-tracker</h1>

      <div className="card">
        <div className="row between">
          <div>
            <span className={'status-dot ' + (snap.carConnected ? 'good' : 'bad')} />
            <strong>{snap.carConnected ? 'In car' : 'Not in car'}</strong>
          </div>
          <button className="secondary" onClick={toggleManual}>
            {manual ? 'Turn off' : 'Manual override'}
          </button>
        </div>
        <div className="muted" style={{ marginTop: 8 }}>
          Tracking only runs while the configured car Bluetooth is connected. Use the manual override when testing.
        </div>
      </div>

      <div className="card">
        <div className="row between">
          <div>
            <span className={'status-dot ' + (snap.state === 'active' ? 'good' : snap.state === 'arming' ? 'warn' : '')} />
            <strong>{STATE_LABEL[snap.state]}</strong>
          </div>
          <span className="mono">{snap.currentSpeedKmh.toFixed(0)} km/h</span>
        </div>
        {snap.state === 'active' && (
          <div className="muted" style={{ marginTop: 8 }}>
            {fmtKm(snap.distanceM)} so far · {snap.pointsCount} points
          </div>
        )}
      </div>

      <div className="card">
        <Link to="/journeys" className="btn" style={{ display: 'block', textAlign: 'center' }}>
          View journeys
        </Link>
      </div>
    </>
  );
}
