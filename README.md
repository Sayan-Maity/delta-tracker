# Delta Tracker — Crypto Price Tracker

Setup guide to run the **Delta Tracker** mobile app (React Native + Expo + TypeScript) locally against the [`saxenanickk/socket-custom-load`](https://github.com/saxenanickk/socket-custom-load) mock WebSocket server.

## Setup Guide :

### Step 1: Prerequisites :

- **Node.js** (v18+) & **npm** (or **Bun** for the mock server)
- **Expo Go** app on iOS/Android (or iOS Simulator / Android Emulator)

### Step 2: Server Setup (`socket-custom-load`) :

Open **Terminal 1** and start the mock WebSocket & config server:

```bash
git clone https://github.com/saxenanickk/socket-custom-load.git
cd socket-custom-load
bun install && bun start
# If Bun is not installed, use Node instead:
# npm install && node index.js
```

### Step 3: Mobile App Setup (`delta-tracker`)

Open **Terminal 2** and start the Expo dev server:

```bash
git clone https://github.com/Sayan-Maity/delta-tracker.git
cd delta-tracker
npm install
npx expo start
```

### Step 4: Connect Your Device / Simulator

If testing on a physical phone, install the **Expo Go** app (Google Play Store / Apple App Store) first so you can scan the QR code shown in **Terminal 2** and start using the app.

By default, the app connects to `localhost`. Pick your setup below:

| Target                             | How to Connect                                                                                    | Mock Server Host (in **Settings** tab)        |
| ---------------------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| **iOS Simulator**                  | Press `i` in the Expo terminal                                                                    | `localhost` _(default)_                       |
| **Android Phone (USB)**            | Run `adb reverse tcp:8080 tcp:8080 && adb reverse tcp:3000 tcp:3000`, then scan QR in **Expo Go** | `localhost` _(default)_                       |
| **Phone over Wi-Fi (recommended)** | Ensure phone & computer share the same Wi-Fi, scan QR in **Expo Go**                              | Your computer's LAN IP (e.g., `192.168.1.42`) |
| **Android Emulator**               | Press `a` in the Expo terminal (or run `adb reverse` above)                                       | `10.0.2.2`                                    |

---

## Approach :

- **Modular 3-Tab Architecture:** Split into **Home** (live 6-symbol market list, search, persisted Favorites), **Trade** (inline contract switcher, 24h ticker strip, mirrored 16-level Order Book, and 25-row Recent Trades), and **Settings** (Dark/Light theme, Mock Server Host, and Test Zone stress presets).
- **Smooth High-Frequency Updates:** Instead of re-rendering React on every WebSocket message, a lightweight ingestion buffer (`src/store/ingestionBuffer.ts`) batches incoming updates outside React and commits to Zustand every `300ms` (with a `16ms` fast first paint). It also skips duplicate 30 KB orderbook frames before `JSON.parse`, trims 500-level orderbooks down to 16 levels, and caps Recent Trades to 25 pre-mounted fixed slots.
- **Clean WebSocket Lifecycle & Resilience:** A singleton `WSManager` reference-counts active subscriptions, unsubscribes hidden tabs/old symbols cleanly, drops stale in-flight messages using `subscriptionVersion`, pauses streams in the background (`AppState`), detects offline state (`NetInfo`), and reconnects automatically with exponential backoff and a `5s` silent-server watchdog.

## Improvements over time :

- Build a standalone release Android `.apk` (via EAS) and benchmark release-mode Hermes FPS/CPU/RAM with **Flashlight** without Expo Go dev overhead.
- Replace `AsyncStorage` with **MMKV** inside a custom dev build for synchronous startup reads.
- Add automated end-to-end navigation soak tests with **Maestro** in CI.

## Documentation, Screenshots & Health Report :

For product screenshots, performance benchmarks (`59 UI FPS`, 25× soak RAM profile), error-handling walkthrough, and full static/test results (`React Doctor`, `Knip`, `Expo Doctor`, `Jest`), see the public Notion doc:

- [Delta Tracker — Full Walkthrough & Health Report (Notion)](https://app.notion.com/p/4427ea0d4fc1809ea13ffdaecd507f37)
