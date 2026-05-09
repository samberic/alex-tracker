import { LocalNotifications } from '@capacitor/local-notifications';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

const NAV_PREFIX = '#/journey/';

let pendingDeepLink: string | null = null;
let onDeepLink: ((id: string) => void) | null = null;

export async function initNotifications(): Promise<void> {
  if (Capacitor.getPlatform() !== 'web') {
    try {
      await LocalNotifications.requestPermissions();
    } catch {
      // permissions can be re-requested later
    }
  }

  await LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
    const id = action.notification?.extra?.journeyId as string | undefined;
    if (id) deliverDeepLink(id);
  });

  await App.addListener('appUrlOpen', (e) => {
    // alex-tracker://journey/<id>
    const url = e.url;
    const idx = url.indexOf('/journey/');
    if (idx >= 0) deliverDeepLink(url.slice(idx + '/journey/'.length));
  });
}

function deliverDeepLink(id: string): void {
  if (onDeepLink) onDeepLink(id);
  else pendingDeepLink = id;
}

export function setDeepLinkHandler(handler: (id: string) => void): () => void {
  onDeepLink = handler;
  if (pendingDeepLink) {
    handler(pendingDeepLink);
    pendingDeepLink = null;
  }
  return () => {
    if (onDeepLink === handler) onDeepLink = null;
  };
}

export async function notifyJourneyEnded(journeyId: string, distanceKm: number, durationMin: number): Promise<void> {
  if (Capacitor.getPlatform() === 'web') {
    console.info('[notify] journey ended', journeyId);
    return;
  }
  const id = Math.floor(Date.now() / 1000) % 2_000_000_000;
  await LocalNotifications.schedule({
    notifications: [
      {
        id,
        title: 'Journey ended',
        body: `${distanceKm.toFixed(1)} km · ${Math.round(durationMin)} min · tap if this was a work trip`,
        extra: { journeyId },
        smallIcon: 'ic_stat_icon',
      },
    ],
  });
}

export { NAV_PREFIX };
