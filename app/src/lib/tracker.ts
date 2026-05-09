import { Capacitor } from '@capacitor/core';
import { BackgroundGeolocation, type CallbackError, type Location } from '@capacitor-community/background-geolocation';
import type { GeoPoint, Journey, Settings } from './types';
import {
  DEFAULT_SETTINGS,
  getActiveJourneyId,
  getJourney,
  getSettings,
  setActiveJourneyId,
  upsertJourney,
} from './storage';
import { haversineM, msToKmh } from './geo';
import { notifyJourneyEnded } from './notifications';
import { pushJourney, isApiConfigured } from './api';
import { bluetoothGate } from './bluetooth';

type State = 'idle' | 'arming' | 'active' | 'cooling';

type Listener = (snapshot: TrackerSnapshot) => void;

export type TrackerSnapshot = {
  state: State;
  carConnected: boolean;
  currentSpeedKmh: number;
  currentJourneyId: string | null;
  pointsCount: number;
  distanceM: number;
};

class Tracker {
  private settings: Settings = DEFAULT_SETTINGS;
  private state: State = 'idle';
  private watcherId: string | null = null;
  private listeners = new Set<Listener>();

  // running journey accumulator
  private journeyId: string | null = null;
  private points: GeoPoint[] = [];
  private maxSpeedMs = 0;
  private speedSumMs = 0;
  private distanceM = 0;
  private startedAt = 0;

  // dwell windows
  private aboveStartSince: number | null = null;
  private belowEndSince: number | null = null;
  private currentSpeedKmh = 0;

  async init(): Promise<void> {
    this.settings = await getSettings();

    // Recover an in-flight journey if app was killed mid-trip.
    const activeId = await getActiveJourneyId();
    if (activeId) {
      const j = await getJourney(activeId);
      if (j) {
        this.journeyId = j.id;
        this.points = j.points;
        this.distanceM = j.distanceM;
        this.maxSpeedMs = (j.maxSpeedKmh / 3.6);
        this.speedSumMs = (j.avgSpeedKmh / 3.6) * j.points.length;
        this.startedAt = j.startedAt;
        this.state = 'active';
      }
    }

    await bluetoothGate.init();
    bluetoothGate.onChange((connected) => {
      void this.onCarConnectionChange(connected);
    });
    bluetoothGate.startPolling();

    if (bluetoothGate.isConnected() || this.settings.manualOverride) {
      await this.startWatcher();
    }
  }

  async refreshSettings(): Promise<void> {
    this.settings = await getSettings();
    await bluetoothGate.refresh();
    if ((bluetoothGate.isConnected() || this.settings.manualOverride) && !this.watcherId) {
      await this.startWatcher();
    } else if (!bluetoothGate.isConnected() && !this.settings.manualOverride && this.watcherId) {
      await this.stopWatcher();
    }
    this.emit();
  }

  onChange(l: Listener): () => void {
    this.listeners.add(l);
    l(this.snapshot());
    return () => this.listeners.delete(l);
  }

  snapshot(): TrackerSnapshot {
    return {
      state: this.state,
      carConnected: bluetoothGate.isConnected() || this.settings.manualOverride,
      currentSpeedKmh: this.currentSpeedKmh,
      currentJourneyId: this.journeyId,
      pointsCount: this.points.length,
      distanceM: this.distanceM,
    };
  }

  private emit(): void {
    const s = this.snapshot();
    for (const l of this.listeners) l(s);
  }

  private async onCarConnectionChange(connected: boolean): Promise<void> {
    if (connected) {
      await this.startWatcher();
    } else {
      // bluetooth dropped: if we have an active journey, finalise it now
      if (this.state === 'active') await this.finalizeJourney('bluetooth-disconnected');
      await this.stopWatcher();
    }
    this.emit();
  }

  private async startWatcher(): Promise<void> {
    if (this.watcherId) return;
    if (Capacitor.getPlatform() === 'web') {
      // Browser fallback for development.
      const id = navigator.geolocation.watchPosition(
        (p) => this.onLocation({
          latitude: p.coords.latitude,
          longitude: p.coords.longitude,
          accuracy: p.coords.accuracy ?? null,
          speed: p.coords.speed ?? null,
          time: p.timestamp,
          altitude: p.coords.altitude ?? null,
          altitudeAccuracy: p.coords.altitudeAccuracy ?? null,
          bearing: p.coords.heading ?? null,
          simulated: false,
        } as unknown as Location),
        (e) => console.warn('geo error', e),
        { enableHighAccuracy: true, maximumAge: 1000 }
      );
      this.watcherId = String(id);
      return;
    }

    this.watcherId = await BackgroundGeolocation.addWatcher(
      {
        backgroundMessage: 'Tracking journey while connected to car',
        backgroundTitle: 'alex-tracker',
        requestPermissions: true,
        stale: false,
        distanceFilter: 10,
      },
      (location: Location | undefined, error: CallbackError | undefined) => {
        if (error) {
          if (error.code === 'NOT_AUTHORIZED') {
            void BackgroundGeolocation.openSettings();
          }
          return;
        }
        if (location) this.onLocation(location);
      }
    );
  }

  private async stopWatcher(): Promise<void> {
    if (!this.watcherId) return;
    if (Capacitor.getPlatform() === 'web') {
      navigator.geolocation.clearWatch(Number(this.watcherId));
    } else {
      await BackgroundGeolocation.removeWatcher({ id: this.watcherId });
    }
    this.watcherId = null;
  }

  private onLocation(loc: Location): void {
    const now = loc.time ?? Date.now();
    const speedMs = typeof loc.speed === 'number' && loc.speed >= 0 ? loc.speed : 0;
    this.currentSpeedKmh = msToKmh(speedMs);

    const point: GeoPoint = {
      t: now,
      lat: loc.latitude,
      lng: loc.longitude,
      speed: speedMs,
      acc: typeof loc.accuracy === 'number' ? loc.accuracy : null,
    };

    if (this.state === 'idle' || this.state === 'arming') {
      if (this.currentSpeedKmh >= this.settings.startSpeedKmh) {
        if (this.aboveStartSince == null) this.aboveStartSince = now;
        const dwellMs = now - this.aboveStartSince;
        if (dwellMs >= this.settings.startDwellS * 1000) {
          this.beginJourney(point);
        } else {
          this.state = 'arming';
        }
      } else {
        this.aboveStartSince = null;
        this.state = 'idle';
      }
      this.emit();
      return;
    }

    if (this.state === 'active') {
      this.appendPoint(point);

      if (this.currentSpeedKmh < this.settings.endSpeedKmh) {
        if (this.belowEndSince == null) this.belowEndSince = now;
        if (now - this.belowEndSince >= this.settings.endDwellS * 1000) {
          void this.finalizeJourney('low-speed-dwell');
        }
      } else {
        this.belowEndSince = null;
      }
      this.emit();
      return;
    }
  }

  private beginJourney(first: GeoPoint): void {
    this.journeyId = `${first.t}-${Math.random().toString(36).slice(2, 8)}`;
    this.points = [first];
    this.maxSpeedMs = first.speed ?? 0;
    this.speedSumMs = first.speed ?? 0;
    this.distanceM = 0;
    this.startedAt = first.t;
    this.aboveStartSince = null;
    this.belowEndSince = null;
    this.state = 'active';
    void setActiveJourneyId(this.journeyId);
    void this.persistInProgress();
  }

  private appendPoint(p: GeoPoint): void {
    const prev = this.points[this.points.length - 1];
    if (prev) this.distanceM += haversineM(prev.lat, prev.lng, p.lat, p.lng);
    this.points.push(p);
    const sp = p.speed ?? 0;
    if (sp > this.maxSpeedMs) this.maxSpeedMs = sp;
    this.speedSumMs += sp;

    // Persist every ~10 points so a crash doesn't lose much.
    if (this.points.length % 10 === 0) void this.persistInProgress();
  }

  private async persistInProgress(): Promise<void> {
    if (!this.journeyId) return;
    const j = this.buildJourney(this.points[this.points.length - 1]?.t ?? Date.now());
    await upsertJourney(j);
  }

  private buildJourney(endedAt: number): Journey {
    const first = this.points[0];
    const last = this.points[this.points.length - 1] ?? first;
    const durationS = Math.max(1, Math.round((endedAt - this.startedAt) / 1000));
    const avgSpeedMs = this.points.length > 0 ? this.speedSumMs / this.points.length : 0;
    return {
      id: this.journeyId!,
      startedAt: this.startedAt,
      endedAt,
      startLat: first.lat,
      startLng: first.lng,
      endLat: last.lat,
      endLng: last.lng,
      distanceM: this.distanceM,
      durationS,
      maxSpeedKmh: msToKmh(this.maxSpeedMs),
      avgSpeedKmh: msToKmh(avgSpeedMs),
      isWork: false,
      note: null,
      points: this.points,
      syncedAt: null,
    };
  }

  private async finalizeJourney(reason: string): Promise<void> {
    if (!this.journeyId) return;
    const endedAt = this.points[this.points.length - 1]?.t ?? Date.now();
    const journey = this.buildJourney(endedAt);

    // Discard absurdly short journeys (likely false starts).
    const tooShort = journey.distanceM < 200 || journey.durationS < 60;
    if (tooShort) {
      console.info(`[tracker] discarding short journey (${reason})`, journey.distanceM, 'm');
    } else {
      await upsertJourney(journey);
      await notifyJourneyEnded(journey.id, journey.distanceM / 1000, journey.durationS / 60);
      if (isApiConfigured()) {
        try { await pushJourney(journey); } catch (e) { console.warn('push failed', e); }
      }
    }

    this.journeyId = null;
    this.points = [];
    this.distanceM = 0;
    this.maxSpeedMs = 0;
    this.speedSumMs = 0;
    this.startedAt = 0;
    this.belowEndSince = null;
    this.aboveStartSince = null;
    this.state = 'idle';
    await setActiveJourneyId(null);
    this.emit();
  }
}

export const tracker = new Tracker();

export async function initTracker(): Promise<void> {
  await tracker.init();
}
