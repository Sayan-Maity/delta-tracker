# Delta Tracker — Crypto Price Tracker

Setup guide for running the React Native (Expo + TypeScript) Crypto Price Tracker against the [`saxenanickk/socket-custom-load`](https://github.com/saxenanickk/socket-custom-load) mock WebSocket server.

## Setup Guide

### 1. Start the Mock WebSocket Server

```bash
git clone https://github.com/saxenanickk/socket-custom-load.git
cd socket-custom-load
bun install && bun start
# (Or if Bun is not installed: npm install && node index.js)
# Listens on ws://localhost:8080 (WS) and http://localhost:3000 (HTTP config API)
```

### 2. Start the App (Expo Go)

```bash
npm install
npx expo start
```

#### Connecting Your Device / Simulator

- **iOS Simulator:** Connects to `ws://localhost:8080` and `http://localhost:3000` automatically.
- **Physical Android Phone (USB — Recommended):** Run once while connected via ADB, then scan the QR code in Expo Go:
  ```bash
  adb reverse tcp:8080 tcp:8080 && adb reverse tcp:3000 tcp:3000
  ```
- **Android Emulator:** Open the **Settings** tab and set **Mock Server Host** to `10.0.2.2` (or use `adb reverse` above).
- **Physical Phone over Wi-Fi:** Open the **Settings** tab and set **Mock Server Host** to your computer's LAN IP (e.g., `192.168.1.42`).

### 3. Run Verification & Tests

```bash
npm run lint
npm run typecheck
npm test
```
