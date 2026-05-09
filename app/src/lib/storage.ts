import { Preferences } from '@capacitor/preferences';
import type { Journey, Settings } from './types';

const SETTINGS_KEY = 'settings';
const JOURNEYS_KEY = 'journeys';
const ACTIVE_KEY = 'active-journey';

export const DEFAULT_SETTINGS: Settings = {
  carDeviceId: null,
  carDeviceName: null,
  manualOverride: false,
  startSpeedKmh: 15,
  endSpeedKmh: 5,
  startDwellS: 30,
  endDwellS: 180,
};

export async function getSettings(): Promise<Settings> {
  const { value } = await Preferences.get({ key: SETTINGS_KEY });
  if (!value) return DEFAULT_SETTINGS;
  try {
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(value) as Partial<Settings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(s: Settings): Promise<void> {
  await Preferences.set({ key: SETTINGS_KEY, value: JSON.stringify(s) });
}

export async function getJourneys(): Promise<Journey[]> {
  const { value } = await Preferences.get({ key: JOURNEYS_KEY });
  if (!value) return [];
  try {
    return JSON.parse(value) as Journey[];
  } catch {
    return [];
  }
}

async function setJourneys(list: Journey[]): Promise<void> {
  await Preferences.set({ key: JOURNEYS_KEY, value: JSON.stringify(list) });
}

export async function upsertJourney(j: Journey): Promise<void> {
  const list = await getJourneys();
  const idx = list.findIndex((x) => x.id === j.id);
  if (idx >= 0) list[idx] = j;
  else list.unshift(j);
  await setJourneys(list);
}

export async function getJourney(id: string): Promise<Journey | undefined> {
  const list = await getJourneys();
  return list.find((j) => j.id === id);
}

export async function getActiveJourneyId(): Promise<string | null> {
  const { value } = await Preferences.get({ key: ACTIVE_KEY });
  return value ?? null;
}

export async function setActiveJourneyId(id: string | null): Promise<void> {
  if (id == null) await Preferences.remove({ key: ACTIVE_KEY });
  else await Preferences.set({ key: ACTIVE_KEY, value: id });
}
