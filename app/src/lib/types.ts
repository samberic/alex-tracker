export type GeoPoint = {
  t: number;       // unix ms
  lat: number;
  lng: number;
  speed: number | null; // m/s
  acc: number | null;   // metres
};

export type Journey = {
  id: string;
  startedAt: number;
  endedAt: number;
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  distanceM: number;
  durationS: number;
  maxSpeedKmh: number;
  avgSpeedKmh: number;
  isWork: boolean;
  note: string | null;
  points: GeoPoint[];
  syncedAt?: number | null;
};

export type Settings = {
  carDeviceId: string | null;     // BLE device id, if applicable
  carDeviceName: string | null;   // display name, also used for audio-route matching on iOS
  manualOverride: boolean;        // bypass bluetooth gating (use when in car)
  startSpeedKmh: number;
  endSpeedKmh: number;
  startDwellS: number;
  endDwellS: number;
};
