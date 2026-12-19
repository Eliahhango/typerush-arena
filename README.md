# TypeRush Arena

Real-time multiplayer typing racing game built with **React + Vite + HTML5 Canvas + Web Audio API** on the frontend and **Node.js + WebSockets (`ws`)** on the backend.

## Features
- **Solo vs AI** and **Online Live Multiplayer** (Quick Match & Private Room Codes)
- **6 Unlockable Cars** with price-scaled **Power**, **Nitro Charge Speed**, **Nitro Surge Multiplier**, custom silhouettes, exhaust flames, and engine pitch
- **Pro Membership** testing mode (all cars unlocked, `+25%` cash & XP bonus, golden aura)
- **3 Dynamic Track Weather Themes**: Rainy Night (lightning, thunder, wet reflections, splashes), Sunset (horizon sun disc), and Neon City
- **Personal Best Ghost Pacer**, **WPM Speed Curve Sparkline**, **Missed Keys Diagnostics**, **Achievements**, **Driver XP Levels**, and **Custom Text Mode**

## Local Development
```bash
npm install
npm run server   # starts WebSocket backend on ws://127.0.0.1:3001
npm run dev      # starts Vite frontend on http://127.0.0.1:5173
```

## Deployment
- **Frontend (Vercel)**: Deploy repo root with build command `npm run build`, output `dist`, and set env var `VITE_WS_URL=wss://<your-railway-domain>`.
- **Backend (Railway)**: Run `npm run server` (server binds to `0.0.0.0` on `process.env.PORT` with health check at `/health`).
