// TypeRush Real-Time Multiplayer Backend (HTTP health + WebSocket rooms)
import http from "node:http";
import { WebSocketServer } from "ws";

const PORT = Number(process.env.PORT || 3001);

const PASSAGES = [
  "Tom and Mark went rafting on a nice summer morning. But they were unaware that the current was unusually strong that day. They got swept far from shore and had to take turn rowing the raft back to shore.",
  "The rain tapped softly against the windshield as the city lights blurred into streaks of amber and cyan. Five drivers gripped their wheels, waiting for the green light to explode down the wet avenue.",
  "Great typists do not rush blindly through every word. They build a smooth rhythm, keep their eyes slightly ahead of the cursor, and trust their fingers to strike the right keys without looking down.",
  "A sudden gust of wind swept across the harbor bridge while the ferry sounded its deep horn below. Seagulls wheeled upward into the silver clouds, chasing the fading glow of the late afternoon sun.",
  "Every championship race is won in the quiet moments before the finish line. Staying calm after a small mistake and recovering fast matters far more than panicking when the clock begins to climb.",
  "Under the neon arches of the midnight circuit, turbo engines hummed in harmony. Sparks danced briefly over the asphalt as the lead car carved a clean line into the final straightaway."
];

const BOT_NAMES = ["ApexBot", "TurboGhost", "NeonPacer", "ShiftRunner", "DriftAI"];
const BOT_CARS = ["azure_bolt", "violet_drift", "emerald_viper", "sunset_fury"];

const rooms = new Map();
let clientSeq = 1;

function randomRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function getOrCreatePublicRoom(difficulty = "medium", theme = "rainy") {
  for (const room of rooms.values()) {
    if (room.isPublic && room.phase === "waiting" && room.players.size < 5) {
      return room;
    }
  }
  const code = randomRoomCode();
  const room = createRoom(code, true, difficulty, theme);
  rooms.set(code, room);
  return room;
}

function createRoom(code, isPublic, difficulty = "medium", theme = "rainy") {
  return {
    code,
    isPublic,
    difficulty,
    theme,
    phase: "waiting", // waiting | countdown | racing | finished
    passage: PASSAGES[Math.floor(Math.random() * PASSAGES.length)],
    players: new Map(), // id -> playerState
    bots: [],
    waitTimer: null,
    countdownTimers: [],
    broadcastTimer: null,
    raceStartAt: 0
  };
}

function serializeRoom(room) {
  const humanList = Array.from(room.players.values()).map((p) => ({
    id: p.id,
    name: p.name,
    carId: p.carId,
    isPro: Boolean(p.isPro),
    isBot: false,
    progress: p.progress,
    wpm: p.wpm,
    braking: p.braking,
    finishTime: p.finishTime
  }));
  const botList = room.bots.map((b) => ({
    id: b.id,
    name: b.name,
    carId: b.carId,
    isPro: false,
    isBot: true,
    progress: b.progress,
    wpm: b.wpm,
    braking: b.braking,
    finishTime: b.finishTime
  }));
  return {
    code: room.code,
    isPublic: room.isPublic,
    phase: room.phase,
    difficulty: room.difficulty,
    theme: room.theme,
    passage: room.passage,
    racers: [...humanList, ...botList].slice(0, 5)
  };
}

function broadcast(room, payload) {
  const msg = JSON.stringify(payload);
  for (const p of room.players.values()) {
    if (p.ws.readyState === 1) {
      p.ws.send(msg);
    }
  }
}

function fillBots(room) {
  const needed = Math.max(0, 5 - room.players.size);
  const diffSpeeds = {
    easy: [34, 52],
    medium: [52, 78],
    pro: [76, 106],
    legend: [100, 132]
  };
  const [min, max] = diffSpeeds[room.difficulty] || diffSpeeds.medium;
  room.bots = [];
  for (let i = 0; i < needed; i++) {
    room.bots.push({
      id: `bot_${i + 1}`,
      name: BOT_NAMES[i % BOT_NAMES.length],
      carId: BOT_CARS[i % BOT_CARS.length],
      baseWpm: min + Math.random() * (max - min),
      wpm: 0,
      progress: 0,
      braking: false,
      finishTime: null,
      wobblePhase: Math.random() * Math.PI * 2
    });
  }
}

function clearRoomTimers(room) {
  if (room.waitTimer) {
    clearTimeout(room.waitTimer);
    room.waitTimer = null;
  }
  if (room.broadcastTimer) {
    clearInterval(room.broadcastTimer);
    room.broadcastTimer = null;
  }
  room.countdownTimers.forEach((id) => clearTimeout(id));
  room.countdownTimers = [];
}

function startRoomCountdown(room) {
  if (room.phase !== "waiting") return;
  if (room.waitTimer) {
    clearTimeout(room.waitTimer);
    room.waitTimer = null;
  }
  room.phase = "countdown";
  fillBots(room);

  broadcast(room, { type: "countdown", step: "ready", text: "READY", room: serializeRoom(room) });

  room.countdownTimers.push(
    setTimeout(() => {
      broadcast(room, { type: "countdown", step: "set", text: "SET", room: serializeRoom(room) });
    }, 900)
  );

  room.countdownTimers.push(
    setTimeout(() => {
      room.phase = "racing";
      room.raceStartAt = Date.now();
      broadcast(room, { type: "race_start", text: "TYPE", room: serializeRoom(room) });

      let lastTick = Date.now();
      room.broadcastTimer = setInterval(() => {
        const now = Date.now();
        const dt = Math.min(0.2, (now - lastTick) / 1000);
        lastTick = now;
        const elapsed = (now - room.raceStartAt) / 1000;

        // Advance fill-in bots server-side so all humans see identical bot positions
        for (const b of room.bots) {
          if (b.finishTime !== null) continue;
          const wobble = Math.sin(elapsed * 1.15 + b.wobblePhase) * 6.5;
          b.wpm = Math.max(20, b.baseWpm + wobble);
          const cps = (b.wpm * 5) / 60;
          b.progress = Math.min(1, b.progress + (cps / room.passage.length) * dt);
          if (b.progress >= 1) b.finishTime = elapsed;
        }

        broadcast(room, { type: "state", room: serializeRoom(room) });
      }, 90);
    }, 1800)
  );
}

function scheduleAutoStart(room) {
  if (room.phase !== "waiting") return;
  if (room.players.size >= 5) {
    startRoomCountdown(room);
    return;
  }
  if (!room.waitTimer) {
    // Give friends 3.5 seconds to join before filling empty slots with bots and starting
    room.waitTimer = setTimeout(() => {
      if (room.players.size > 0 && room.phase === "waiting") {
        startRoomCountdown(room);
      }
    }, 3500);
  }
}

function removePlayerFromRoom(ws) {
  const room = ws.room;
  if (!room) return;
  room.players.delete(ws.clientId);
  ws.room = null;
  if (room.players.size === 0) {
    clearRoomTimers(room);
    rooms.delete(room.code);
  } else {
    broadcast(room, { type: "state", room: serializeRoom(room) });
  }
}

const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        ok: true,
        rooms: rooms.size,
        players: Array.from(rooms.values()).reduce((sum, r) => sum + r.players.size, 0)
      })
    );
    return;
  }
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("TypeRush Multiplayer Server is running.\n");
});

const wss = new WebSocketServer({ server });

wss.on("connection", (ws) => {
  ws.clientId = `p_${clientSeq++}`;
  ws.room = null;

  ws.send(JSON.stringify({ type: "welcome", clientId: ws.clientId }));

  ws.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.type === "join") {
      removePlayerFromRoom(ws);
      const requestedCode = String(msg.roomCode || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      const difficulty = String(msg.difficulty || "medium");
      const theme = String(msg.theme || "rainy");

      let room;
      if (requestedCode) {
        room = rooms.get(requestedCode);
        if (!room || room.phase !== "waiting") {
          room = createRoom(requestedCode, false, difficulty, theme);
          rooms.set(requestedCode, room);
        }
      } else {
        room = getOrCreatePublicRoom(difficulty, theme);
      }

      const player = {
        id: ws.clientId,
        ws,
        name: String(msg.name || "Driver").slice(0, 18),
        carId: String(msg.carId || "coral_gt"),
        isPro: Boolean(msg.isPro),
        progress: 0,
        wpm: 0,
        braking: false,
        finishTime: null
      };

      room.players.set(ws.clientId, player);
      ws.room = room;

      ws.send(JSON.stringify({ type: "joined", clientId: ws.clientId, room: serializeRoom(room) }));
      broadcast(room, { type: "state", room: serializeRoom(room) });
      scheduleAutoStart(room);
      return;
    }

    if (msg.type === "progress" && ws.room) {
      const p = ws.room.players.get(ws.clientId);
      if (!p) return;
      p.progress = Math.max(0, Math.min(1, Number(msg.progress) || 0));
      p.wpm = Math.max(0, Number(msg.wpm) || 0);
      p.braking = Boolean(msg.braking);
      return;
    }

    if (msg.type === "finish" && ws.room) {
      const p = ws.room.players.get(ws.clientId);
      if (!p) return;
      p.progress = 1;
      p.wpm = Math.max(0, Number(msg.wpm) || 0);
      p.braking = false;
      p.finishTime = Number(msg.timeSec) || ((Date.now() - ws.room.raceStartAt) / 1000);
      broadcast(ws.room, { type: "state", room: serializeRoom(ws.room) });
      return;
    }

    if (msg.type === "leave") {
      removePlayerFromRoom(ws);
    }
  });

  ws.on("close", () => {
    removePlayerFromRoom(ws);
  });
});

const HOST = process.env.HOST || (process.env.PORT ? "0.0.0.0" : "127.0.0.1");

server.listen(PORT, HOST, () => {
  console.log(`TypeRush Multiplayer Server listening on http://${HOST}:${PORT} (ws://${HOST}:${PORT})`);
});
