# Delta Tracker — Crypto Price Tracker

Setup guide to run the **Delta Tracker** mobile app (React Native + Expo + TypeScript) locally against the [`saxenanickk/socket-custom-load`](https://github.com/saxenanickk/socket-custom-load) mock WebSocket server.

## Prerequisites

- **Node.js** (v18+) & **npm** (or **Bun** for the mock server)
- **Expo Go** app on iOS/Android (or iOS Simulator / Android Emulator)

---

## Step 1: Server Setup (`socket-custom-load`)

Open **Terminal 1** and start the mock WebSocket & config server:

```bash
git clone https://github.com/saxenanickk/socket-custom-load.git
cd socket-custom-load
bun install && bun start
# If Bun is not installed, use Node instead:
# npm install && node index.js
```

> Runs WebSocket market streams on `ws://localhost:8080` and the interval config API on `http://localhost:3000`.

---

## Step 2: Mobile App Setup (`delta-tracker`)

Open **Terminal 2** and start the Expo dev server:

```bash
git clone https://github.com/Sayan-Maity/delta-tracker.git
cd delta-tracker
npm install
npx expo start
```

### Connect Your Device / Simulator

> If testing on a physical phone, install the **Expo Go** app (Google Play Store / Apple App Store) first so you can scan the QR code shown by `npx expo start`.

By default, the app connects to `localhost`. Pick your setup below:

| Target                  | How to Connect                                                                                    | Mock Server Host (in **Settings** tab)        |
| ----------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| **iOS Simulator**       | Press `i` in the Expo terminal                                                                    | `localhost` _(default)_                       |
| **Android Phone (USB)** | Run `adb reverse tcp:8080 tcp:8080 && adb reverse tcp:3000 tcp:3000`, then scan QR in **Expo Go** | `localhost` _(default)_                       |
| **Phone over Wi-Fi**    | Ensure phone & computer share the same Wi-Fi, scan QR in **Expo Go**                              | Your computer's LAN IP (e.g., `192.168.1.42`) |
| **Android Emulator**    | Press `a` in the Expo terminal (or run `adb reverse` above)                                       | `10.0.2.2`                                    |

---

## Step 3: Run Checks & Unit Tests

```bash
npm run lint
npm run typecheck
npm test
```
