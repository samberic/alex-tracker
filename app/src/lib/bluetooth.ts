import { Capacitor } from '@capacitor/core';
import { BleClient, type BleDevice } from '@capacitor-community/bluetooth-le';
import { getSettings } from './storage';

/**
 * Car-presence detection.
 *
 * iOS limitation: most car stereos use Bluetooth Classic (A2DP/HFP), which
 * `bluetooth-le` cannot enumerate. The reliable iOS path is a thin native
 * plugin around `AVAudioSession.routeChangeNotification` that fires when the
 * audio output port matches the configured car name. Until that plugin lands,
 * iOS users should toggle the manual override on the Home screen.
 *
 * Android: `bluetooth-le` can see paired devices' connection state via the
 * Bonded device API (when implemented in a small native helper). For now we
 * also fall back to manual override on Android if no detector is available.
 */

type Listener = (connected: boolean) => void;

class BluetoothGate {
  private listeners = new Set<Listener>();
  private connected = false;
  private pollHandle: ReturnType<typeof setInterval> | null = null;

  async init(): Promise<void> {
    const settings = await getSettings();

    if (settings.manualOverride) {
      this.set(true);
      return;
    }

    // Best-effort: on platforms with BLE Classic visibility this could poll
    // bonded devices. Today this is a placeholder that respects the manual
    // override only.
    if (Capacitor.getPlatform() === 'web') {
      this.set(false);
      return;
    }

    try {
      await BleClient.initialize({ androidNeverForLocation: true });
    } catch {
      // ignore - permissions may be denied; user can use manual override
    }
  }

  startPolling(): void {
    if (this.pollHandle) return;
    this.pollHandle = setInterval(() => void this.refresh(), 15_000);
    void this.refresh();
  }

  stopPolling(): void {
    if (this.pollHandle) clearInterval(this.pollHandle);
    this.pollHandle = null;
  }

  async refresh(): Promise<void> {
    const settings = await getSettings();
    if (settings.manualOverride) return this.set(true);
    if (!settings.carDeviceId) return this.set(false);
    // Real check would query the OS for an active connection to the device.
    // BleClient has no portable "is connected to bonded device" API today, so
    // we rely on the manual override. Hook your native plugin in here.
    this.set(this.connected);
  }

  isConnected(): boolean {
    return this.connected;
  }

  set(v: boolean): void {
    if (v === this.connected) return;
    this.connected = v;
    for (const l of this.listeners) l(v);
  }

  onChange(l: Listener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  /** Convenience: scan for nearby BLE devices the user can pick as their car. */
  async scan(durationMs = 6000): Promise<BleDevice[]> {
    const found: BleDevice[] = [];
    try {
      await BleClient.initialize({ androidNeverForLocation: true });
      await BleClient.requestLEScan({ allowDuplicates: false }, (r) => {
        if (r.device && !found.some((d) => d.deviceId === r.device.deviceId)) {
          found.push(r.device);
        }
      });
      await new Promise((r) => setTimeout(r, durationMs));
      await BleClient.stopLEScan();
    } catch (e) {
      console.warn('BLE scan failed', e);
    }
    return found;
  }
}

export const bluetoothGate = new BluetoothGate();
