# alex-tracker

Personal work-travel tracker. Detects journeys automatically while you're driving (GPS + speed + car-Bluetooth gate), prompts you at the end of each journey to mark it as work, and lets you export a date range.

## Layout

```
backend/   Fastify + Prisma + Postgres API. Dockerfile + docker-compose for Coolify.
app/       Vite + React + TypeScript + Capacitor app (iOS / Android).
```

## Quick start

### Backend (local)
```
cd backend
cp .env.example .env
docker compose up -d db
npm install
npx prisma migrate dev
npm run dev
```

### App (web preview)
```
cd app
cp .env.example .env   # point VITE_API_URL at the backend
npm install
npm run dev
```

### App (device)
```
cd app
npm run build
npx cap sync
npx cap open ios     # or: npx cap open android
```

## Deploy backend to Coolify

1. Push this repo to a Git remote Coolify can read.
2. In Coolify, create a new **Application** from the repo, base directory `backend/`, build pack **Dockerfile**.
3. Add a **Postgres** resource and bind `DATABASE_URL` to the app.
4. Set `API_TOKEN` to a long random string (the same value goes into the mobile app's `VITE_API_TOKEN`).
5. Deploy.

## How journey detection works

1. Tracker only runs while the configured car Bluetooth device is connected (or the manual override is on).
2. Background geolocation streams positions; speed is smoothed over the last few samples.
3. A journey starts when smoothed speed exceeds `START_SPEED_KMH` for `START_DWELL_S`.
4. A journey ends when speed stays below `END_SPEED_KMH` for `END_DWELL_S`, **or** when the car Bluetooth disconnects.
5. On end-of-journey the app fires a local notification: *"Journey ended — tap if this was a work trip"*. Tapping opens the journey detail page where you can flip the work flag and add a note.
6. Journeys sync to the backend in the background; export is available from the app and as `GET /journeys/export.csv`.

## iOS Bluetooth note

`bluetooth-le` can't see Bluetooth Classic (which most car stereos use). The plumbing in `app/src/lib/bluetooth.ts` is built around an injectable detector — for iOS the recommended implementation is a thin native plugin around `AVAudioSession` route-change notifications watching for an output port whose name matches the configured car. A stub is included; until it's filled in, use the manual "In car" toggle on the Home screen.
