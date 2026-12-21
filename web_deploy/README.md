# Royal Chess 3D & 2D — Deployment Package

This bundle turns your self-contained **Royal Chess** app into an installable **PWA** with ready-to-wire **Firebase Realtime Database** multiplayer and **Stockfish WASM** support.

## Contents
- `index.html` — Full 3D & 2D Royal Chess app (all 3 HD environments, Hinglish Coach Arjun, Achievements, Daily Streak, Clocks, Puzzles, Analysis Mode, FEN Lab)
- `manifest.json` & `sw.js` — PWA install & offline cache files
- `firebase-config.example.js` — Drop-in Firebase room-code multiplayer sync helper
- `stockfish-bridge.js` — Drop-in Stockfish WASM Web Worker bridge
- `firebase.json` — Firebase Hosting config (includes COOP/COEP headers for Stockfish WASM)

## Quick Deploy (Firebase Hosting)
1. Install Firebase CLI: `npm install -g firebase-tools`
2. Log in and initialize in this folder:
   ```bash
   firebase login
   firebase deploy --only hosting
   ```
3. To enable **real-time 2-phone rooms**:
   - Create a Realtime Database in Firebase Console.
   - Rename `firebase-config.example.js` to `firebase-config.js` and fill in your project keys.
   - Include Firebase compat SDK scripts and `firebase-config.js` in `index.html`, then call `RoyalChessOnline.joinRoom(code, onRemoteMove)`.
4. To enable **Stockfish 3000+ Elo**:
   - Download `stockfish.js` and `stockfish.wasm` from the `stockfish.js` releases page and place them next to `index.html`.
   - Include `<script src="./stockfish-bridge.js"></script>` in `index.html` and call `RoyalChessStockfish.init()`.

## Android APK / Play Store (Optional)
Use **Capacitor** (`npx cap init`, `npx cap add android`, `npx cap open android`) pointing `webDir` to this folder.
