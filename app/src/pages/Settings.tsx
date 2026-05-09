import { useEffect, useState } from 'react';
import type { BleDevice } from '@capacitor-community/bluetooth-le';
import { DEFAULT_SETTINGS, getSettings, saveSettings } from '../lib/storage';
import type { Settings as SettingsT } from '../lib/types';
import { bluetoothGate } from '../lib/bluetooth';
import { tracker } from '../lib/tracker';

export default function Settings() {
  const [s, setS] = useState<SettingsT>(DEFAULT_SETTINGS);
  const [scanning, setScanning] = useState(false);
  const [devices, setDevices] = useState<BleDevice[]>([]);

  useEffect(() => {
    void getSettings().then(setS);
  }, []);

  const persist = async (patch: Partial<SettingsT>) => {
    const next = { ...s, ...patch };
    setS(next);
    await saveSettings(next);
    await tracker.refreshSettings();
  };

  const scan = async () => {
    setScanning(true);
    setDevices([]);
    try {
      const found = await bluetoothGate.scan(6000);
      setDevices(found);
    } finally {
      setScanning(false);
    }
  };

  return (
    <>
      <h1>Settings</h1>

      <div className="card">
        <h2>Car Bluetooth</h2>
        {s.carDeviceName ? (
          <div className="row between">
            <div>
              <strong>{s.carDeviceName}</strong>
              <div className="muted mono" style={{ fontSize: 12 }}>{s.carDeviceId}</div>
            </div>
            <button className="secondary" onClick={() => persist({ carDeviceId: null, carDeviceName: null })}>
              Forget
            </button>
          </div>
        ) : (
          <div className="muted">No car paired. Scan for nearby BLE devices, or just use the manual override on Home.</div>
        )}

        <button onClick={scan} disabled={scanning} style={{ marginTop: 12, width: '100%' }}>
          {scanning ? 'Scanning…' : 'Scan nearby BLE devices'}
        </button>

        {devices.length > 0 && (
          <div style={{ marginTop: 12 }}>
            {devices.map((d) => (
              <button
                key={d.deviceId}
                className="secondary"
                style={{ display: 'block', width: '100%', textAlign: 'left', marginBottom: 6 }}
                onClick={() => persist({ carDeviceId: d.deviceId, carDeviceName: d.name ?? d.deviceId })}
              >
                {d.name ?? '(no name)'}
                <div className="muted mono" style={{ fontSize: 12 }}>{d.deviceId}</div>
              </button>
            ))}
          </div>
        )}

        <div className="muted" style={{ marginTop: 12, fontSize: 12 }}>
          iOS: most car stereos are Bluetooth Classic and won't appear here. The robust path is a small native plugin
          watching <code>AVAudioSession</code> route changes for an output port matching the car name.
        </div>
      </div>

      <div className="card">
        <h2>Detection thresholds</h2>
        <label className="label">Start speed (km/h)</label>
        <input
          type="number" inputMode="decimal" value={s.startSpeedKmh}
          onChange={(e) => persist({ startSpeedKmh: Number(e.target.value) })}
        />
        <label className="label" style={{ marginTop: 12 }}>Start dwell (seconds)</label>
        <input
          type="number" inputMode="numeric" value={s.startDwellS}
          onChange={(e) => persist({ startDwellS: Number(e.target.value) })}
        />
        <label className="label" style={{ marginTop: 12 }}>End speed (km/h)</label>
        <input
          type="number" inputMode="decimal" value={s.endSpeedKmh}
          onChange={(e) => persist({ endSpeedKmh: Number(e.target.value) })}
        />
        <label className="label" style={{ marginTop: 12 }}>End dwell (seconds)</label>
        <input
          type="number" inputMode="numeric" value={s.endDwellS}
          onChange={(e) => persist({ endDwellS: Number(e.target.value) })}
        />
      </div>
    </>
  );
}
