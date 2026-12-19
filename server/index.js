// TypeRush Arena — Full REST API + Creator-Controlled Real-Time Multiplayer Backend
import http from "node:http";
import crypto from "node:crypto";
import { WebSocketServer } from "ws";
import { getDb, scheduleSave } from "./db.js";
import { extractBearer, hashPassword, signToken, verifyPassword, verifyToken } from "./auth.js";
import {
  DIVISIONS,
  calculateLeagueDelta,
  getDivisionForPoints,
  sanitizePublicUser,
  sanitizeUser
} from "./leagues.js";

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || (process.env.PORT ? "0.0.0.0" : "127.0.0.1");

const CAR_PRICES = {
  coral_gt: 0,
  azure_bolt: 1500,
  violet_drift: 2800,
  emerald_viper: 4500,
  sunset_fury: 7500,
  phantom_x: 12000
};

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

function randomId(prefix = "id") {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

function randomRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let tries = 0; tries < 20; tries++) {
    let code = "";
    for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
    if (!rooms.has(code)) return code;
  }
  return randomId("RM").slice(3, 7).toUpperCase();
}

const ALLOWED_ORIGINS = new Set(
  [
    "https://game.elitechwiz.com",
    "https://www.game.elitechwiz.com",
    "https://typerush-arena.vercel.app",
    "http://127.0.0.1:5173",
    "http://localhost:5173",
    "http://127.0.0.1:4173",
    "http://localhost:4173",
    ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(",") : []),
    process.env.FRONTEND_URL
  ]
    .map((o) => String(o || "").trim().replace(/\/$/, ""))
    .filter(Boolean)
);

const rateBuckets = new Map();
const lastRaceAtByUser = new Map();

function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) return fwd.split(",")[0].trim();
  return req.socket?.remoteAddress || "unknown";
}

function checkRateLimit(bucketKey, limit, windowMs) {
  const now = Date.now();
  let entry = rateBuckets.get(bucketKey);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + windowMs };
    rateBuckets.set(bucketKey, entry);
  }
  entry.count += 1;
  return entry.count <= limit;
}

function getCorsHeaders(req) {
  const origin = String(req.headers.origin || "").replace(/\/$/, "");
  const headers = {
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin"
  };
  if (origin && (ALLOWED_ORIGINS.has(origin) || origin.endsWith(".vercel.app"))) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Vary"] = "Origin";
  }
  return headers;
}

function sendJson(req, res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    ...getCorsHeaders(req)
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        req.destroy();
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function findUserById(uid) {
  return getDb().users.find((u) => u.id === uid) || null;
}

function findUserFromToken(token) {
  const verified = verifyToken(token);
  if (!verified) return null;
  const user = findUserById(verified.uid);
  if (!user) return null;
  if ((user.tokenVersion || 0) !== (verified.tv || 0)) return null;
  return user;
}

function getAuthedUser(req) {
  const token = extractBearer(req);
  if (!token) return null;
  return findUserFromToken(token);
}

function applyRaceResultToUser(user, { place, wpm, accuracy, maxStreak, earned, xpEarned, isOnline }) {
  if (!user) return null;
  const prevDiv = getDivisionForPoints(user.leaguePoints || 0);
  const delta = calculateLeagueDelta({ place, wpm, accuracy, isOnline });
  const nextPoints = Math.max(0, (user.leaguePoints || 0) + delta);
  const nextDiv = getDivisionForPoints(nextPoints);

  user.cash = Math.max(0, (user.cash || 0) + Math.round(earned || 0));
  user.xp = Math.max(0, (user.xp || 0) + Math.round(xpEarned || 0));
  user.leaguePoints = nextPoints;
  user.division = nextDiv.id;

  const prevRaces = user.stats?.races || 0;
  const nextRaces = prevRaces + 1;
  const prevAvgWpm = user.stats?.avgWpm || 0;
  const prevAvgAcc = user.stats?.avgAccuracy ?? 100;

  user.stats = {
    races: nextRaces,
    wins: (user.stats?.wins || 0) + (place === 1 ? 1 : 0),
    losses: (user.stats?.losses || 0) + (place === 1 ? 0 : 1),
    bestWpm: Math.max(user.stats?.bestWpm || 0, Number(wpm.toFixed(1))),
    avgWpm: Number(((prevAvgWpm * prevRaces + wpm) / nextRaces).toFixed(1)),
    avgAccuracy: Number(((prevAvgAcc * prevRaces + accuracy) / nextRaces).toFixed(1)),
    maxStreak: Math.max(user.stats?.maxStreak || 0, maxStreak || 0)
  };

  scheduleSave();

  return {
    leagueDelta: delta,
    leaguePoints: nextPoints,
    prevDivision: prevDiv.name,
    newDivision: nextDiv.name,
    promoted: nextDiv.minPoints > prevDiv.minPoints,
    demoted: nextDiv.minPoints < prevDiv.minPoints
  };
}

// ---------- REST API Router ----------
async function handleHttp(req, res) {
  const json = (status, data) => sendJson(req, res, status, data);

  if (req.method === "OPTIONS") {
    res.writeHead(204, getCorsHeaders(req));
    res.end();
    return;
  }

  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = url.pathname;
  const ip = getClientIp(req);

  try {
    if (pathname === "/health" && req.method === "GET") {
      return json(200, {
        ok: true,
        rooms: rooms.size,
        players: Array.from(rooms.values()).reduce((sum, r) => sum + r.players.size, 0),
        users: getDb().users.length
      });
    }

    // ---- Auth ----
    if (pathname === "/api/auth/register" && req.method === "POST") {
      if (!checkRateLimit(`auth_reg:${ip}`, 15, 15 * 60 * 1000)) {
        return json(429, { error: "Too many registration attempts. Please try again later." });
      }
      const body = await readBody(req);
      const username = String(body.username || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");

      if (username.length < 2 || username.length > 20 || !/^[a-zA-Z0-9_ -]+$/.test(username)) {
        return json(400, { error: "Username must be 2-20 letters, numbers, spaces, _ or -." });
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return json(400, { error: "Please enter a valid email address." });
      }
      if (password.length < 6) {
        return json(400, { error: "Password must be at least 6 characters." });
      }

      const db = getDb();
      if (db.users.some((u) => u.email === email)) {
        return json(409, { error: "An account with that email already exists." });
      }
      if (db.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
        return json(409, { error: "That username is already taken." });
      }

      const passwordHash = await hashPassword(password);
      const user = {
        id: randomId("usr"),
        username,
        email,
        passwordHash,
        tokenVersion: 0,
        isPro: false,
        cash: 1500,
        xp: 0,
        leaguePoints: 0,
        division: "bronze",
        ownedCars: ["coral_gt"],
        equippedCar: "coral_gt",
        friends: [],
        achievements: [],
        stats: { races: 0, wins: 0, losses: 0, bestWpm: 0, avgWpm: 0, avgAccuracy: 100, maxStreak: 0 },
        createdAt: Date.now()
      };

      db.users.push(user);
      scheduleSave();

      const token = signToken(user.id, user.tokenVersion);
      return json(201, { token, user: sanitizeUser(user) });
    }

    if (pathname === "/api/auth/login" && req.method === "POST") {
      if (!checkRateLimit(`auth_login:${ip}`, 15, 15 * 60 * 1000)) {
        return json(429, { error: "Too many login attempts. Please wait a few minutes." });
      }
      const body = await readBody(req);
      const identifier = String(body.email || body.username || "").trim().toLowerCase();
      const password = String(body.password || "");
      if (!identifier || !password) {
        return json(400, { error: "Email/username and password are required." });
      }

      const user = getDb().users.find(
        (u) => u.email === identifier || u.username.toLowerCase() === identifier
      );
      if (!user || !(await verifyPassword(password, user.passwordHash))) {
        return json(401, { error: "Invalid credentials. Check your email/username and password." });
      }

      const token = signToken(user.id, user.tokenVersion || 0);
      return json(200, { token, user: sanitizeUser(user) });
    }

    if (pathname === "/api/auth/logout" && req.method === "POST") {
      const user = getAuthedUser(req);
      if (!user) return json(401, { error: "Unauthorized" });
      user.tokenVersion = (user.tokenVersion || 0) + 1;
      scheduleSave();
      return json(200, { ok: true });
    }

    if (pathname === "/api/auth/me" && req.method === "GET") {
      const user = getAuthedUser(req);
      if (!user) return json(401, { error: "Unauthorized" });
      return json(200, { user: sanitizeUser(user) });
    }

    // ---- Garage & Profile ----
    if (pathname === "/api/garage/buy" && req.method === "POST") {
      const user = getAuthedUser(req);
      if (!user) return json(401, { error: "Sign in required" });
      const { carId } = await readBody(req);
      const price = CAR_PRICES[carId];
      if (price === undefined) return json(400, { error: "Unknown vehicle." });
      if (user.ownedCars.includes(carId)) {
        user.equippedCar = carId;
        scheduleSave();
        return json(200, { user: sanitizeUser(user) });
      }
      if (!user.isPro && user.cash < price) {
        return json(400, { error: "Not enough cash for this vehicle." });
      }
      if (!user.isPro) user.cash -= price;
      user.ownedCars.push(carId);
      user.equippedCar = carId;
      scheduleSave();
      return json(200, { user: sanitizeUser(user) });
    }

    if (pathname === "/api/garage/equip" && req.method === "POST") {
      const user = getAuthedUser(req);
      if (!user) return json(401, { error: "Sign in required" });
      const { carId } = await readBody(req);
      if (CAR_PRICES[carId] === undefined) return json(400, { error: "Unknown vehicle." });
      if (!user.isPro && !user.ownedCars.includes(carId)) {
        return json(403, { error: "Purchase this vehicle before equipping." });
      }
      user.equippedCar = carId;
      scheduleSave();
      return json(200, { user: sanitizeUser(user) });
    }

    // ---- Record Completed Race (Server-Authoritative & Anti-Cheat) ----
    if (pathname === "/api/races/record" && req.method === "POST") {
      const user = getAuthedUser(req);
      if (!user) return json(401, { error: "Sign in required" });

      const now = Date.now();
      const lastAt = lastRaceAtByUser.get(user.id) || 0;
      if (now - lastAt < 3000) {
        return json(429, { error: "Please wait a moment before recording another race." });
      }

      const body = await readBody(req);
      const place = Math.max(1, Math.min(5, Math.round(Number(body.place) || 5)));
      const wpm = Number(body.wpm);
      const accuracy = Number(body.accuracy);
      const timeSec = Number(body.timeSec);
      const maxStreak = Math.max(0, Math.min(400, Math.round(Number(body.maxStreak) || 0)));
      const isOnline = Boolean(body.isOnline);

      if (!Number.isFinite(wpm) || wpm < 0 || wpm > 220) {
        return json(400, { error: "Invalid race speed detected." });
      }
      if (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100) {
        return json(400, { error: "Invalid race accuracy." });
      }
      if (!Number.isFinite(timeSec) || timeSec < 2 || timeSec > 1800) {
        return json(400, { error: "Invalid race duration." });
      }

      // Compute prize money & XP authoritatively on the server
      const placeBonus = [1100, 750, 520, 350, 220][place - 1] || 200;
      const speedBonus = Math.round(wpm * 6.5);
      const accBonus = Math.round((accuracy / 100) * 180);
      const streakBonus = Math.round(maxStreak * 3.5);
      const proMult = user.isPro ? 1.25 : 1;
      const earned = Math.round((placeBonus + speedBonus + accBonus + streakBonus) * proMult);
      const xpEarned = Math.round((120 + wpm * 2.5 + (place === 1 ? 140 : 40)) * proMult);

      lastRaceAtByUser.set(user.id, now);

      const league = applyRaceResultToUser(user, {
        place,
        wpm,
        accuracy,
        maxStreak,
        earned,
        xpEarned,
        isOnline
      });

      const raceRec = {
        id: randomId("rc"),
        roomCode: body.roomCode || null,
        mode: isOnline ? "online" : "solo",
        userId: user.id,
        username: user.username,
        carId: user.equippedCar,
        place,
        wpm: Number(wpm.toFixed(1)),
        accuracy: Number(accuracy.toFixed(1)),
        timeSec: Number(timeSec.toFixed(2)),
        earned,
        xpEarned,
        leagueDelta: league.leagueDelta,
        finishedAt: now
      };
      getDb().races.unshift(raceRec);
      if (getDb().races.length > 500) getDb().races.length = 500;
      scheduleSave();

      return json(200, { user: sanitizeUser(user), league, race: raceRec, earned, xpEarned });
    }

    if (pathname === "/api/races/history" && req.method === "GET") {
      const user = getAuthedUser(req);
      if (!user) return json(401, { error: "Sign in required" });
      const items = getDb()
        .races.filter((r) => r.userId === user.id)
        .slice(0, 30);
      return json(200, { history: items });
    }

    // ---- Unlimited Stories ----
    if (pathname === "/api/stories" && req.method === "GET") {
      const now = Date.now();
      const user = getAuthedUser(req);
      const list = getDb()
        .stories.filter((s) => s.permanent || !s.expiresAt || s.expiresAt > now)
        .sort((a, b) => b.createdAt - a.createdAt)
        .map((s) => ({
          ...s,
          likeCount: (s.likes || []).length,
          viewCount: (s.views || []).length,
          likedByMe: user ? (s.likes || []).includes(user.id) : false,
          viewedByMe: user ? (s.views || []).includes(user.id) : false,
          canDelete: user ? s.userId === user.id : false
        }));
      return json(200, { stories: list });
    }

    if (pathname === "/api/stories" && req.method === "POST") {
      const user = getAuthedUser(req);
      if (!user) return json(401, { error: "Sign in to publish stories." });
      if (!checkRateLimit(`story_post:${user.id}`, 15, 60 * 60 * 1000)) {
        return json(429, { error: "Story publishing rate limit reached. Try again later." });
      }
      const body = await readBody(req);
      const title = String(body.title || "").trim().slice(0, 80);
      const content = String(body.content || "").trim().slice(0, 600);
      const category = ["Race Update", "Achievement", "Challenge", "Tip"].includes(body.category)
        ? body.category
        : "Race Update";
      const permanent = Boolean(body.permanent);
      const tint = ["#0f2422", "#132038", "#231936", "#2b1e12", "#12262e"].includes(body.tint)
        ? body.tint
        : "#0f2422";

      if (!title || content.length < 4) {
        return json(400, { error: "Story requires a title and at least a short message." });
      }

      const div = getDivisionForPoints(user.leaguePoints || 0);
      const story = {
        id: randomId("st"),
        userId: user.id,
        authorName: user.username,
        authorCarId: user.equippedCar,
        authorDivision: div.name,
        authorDivisionColor: div.color,
        isPro: Boolean(user.isPro),
        category,
        title,
        content,
        tint,
        permanent,
        expiresAt: permanent ? null : Date.now() + 1000 * 60 * 60 * 24,
        likes: [],
        views: [user.id],
        createdAt: Date.now()
      };
      getDb().stories.unshift(story);
      scheduleSave();
      return json(201, { story: { ...story, likeCount: 0, viewCount: 1, likedByMe: false, viewedByMe: true, canDelete: true } });
    }

    const storyViewMatch = pathname.match(/^\/api\/stories\/([^/]+)\/view$/);
    if (storyViewMatch && req.method === "POST") {
      const user = getAuthedUser(req);
      const story = getDb().stories.find((s) => s.id === storyViewMatch[1]);
      if (!story) return json(404, { error: "Story not found" });
      if (user && !story.views.includes(user.id)) {
        story.views.push(user.id);
        scheduleSave();
      }
      return json(200, { viewCount: story.views.length });
    }

    const storyLikeMatch = pathname.match(/^\/api\/stories\/([^/]+)\/like$/);
    if (storyLikeMatch && req.method === "POST") {
      const user = getAuthedUser(req);
      if (!user) return json(401, { error: "Sign in required" });
      const story = getDb().stories.find((s) => s.id === storyLikeMatch[1]);
      if (!story) return json(404, { error: "Story not found" });
      const idx = story.likes.indexOf(user.id);
      if (idx === -1) story.likes.push(user.id);
      else story.likes.splice(idx, 1);
      scheduleSave();
      return json(200, { likeCount: story.likes.length, likedByMe: idx === -1 });
    }

    const storyDeleteMatch = pathname.match(/^\/api\/stories\/([^/]+)$/);
    if (storyDeleteMatch && req.method === "DELETE") {
      const user = getAuthedUser(req);
      if (!user) return json(401, { error: "Sign in required" });
      const db = getDb();
      const idx = db.stories.findIndex((s) => s.id === storyDeleteMatch[1]);
      if (idx === -1) return json(404, { error: "Story not found" });
      if (db.stories[idx].userId !== user.id) {
        return json(403, { error: "Only the story creator can delete this story." });
      }
      db.stories.splice(idx, 1);
      scheduleSave();
      return json(200, { ok: true });
    }

    // ---- Leagues & Leaderboards ----
    if (pathname === "/api/leagues" && req.method === "GET") {
      const users = getDb().users;
      const divisions = DIVISIONS.map((d) => ({
        ...d,
        playerCount: users.filter((u) => getDivisionForPoints(u.leaguePoints || 0).id === d.id).length
      }));
      return json(200, { divisions });
    }

    if (pathname === "/api/leaderboards" && req.method === "GET") {
      const scope = url.searchParams.get("scope") || "global";
      const me = getAuthedUser(req);
      let list = [...getDb().users];

      if (scope === "league" && me) {
        const myDiv = getDivisionForPoints(me.leaguePoints || 0).id;
        list = list.filter((u) => getDivisionForPoints(u.leaguePoints || 0).id === myDiv);
      } else if (scope === "friends" && me) {
        const friendSet = new Set([...(me.friends || []), me.id]);
        list = list.filter((u) => friendSet.has(u.id));
      }

      list.sort((a, b) => {
        if ((b.leaguePoints || 0) !== (a.leaguePoints || 0)) {
          return (b.leaguePoints || 0) - (a.leaguePoints || 0);
        }
        return (b.stats?.bestWpm || 0) - (a.stats?.bestWpm || 0);
      });

      const ranked = list.slice(0, 50).map((u, idx) => ({
        rank: idx + 1,
        ...sanitizePublicUser(u),
        isMe: me ? u.id === me.id : false
      }));
      return json(200, { scope, leaderboard: ranked });
    }

    // ---- Friends ----
    if (pathname === "/api/friends/add" && req.method === "POST") {
      const user = getAuthedUser(req);
      if (!user) return json(401, { error: "Sign in required" });
      const { username } = await readBody(req);
      const target = getDb().users.find(
        (u) => u.username.toLowerCase() === String(username || "").trim().toLowerCase()
      );
      if (!target) return json(404, { error: "No player found with that username." });
      if (target.id === user.id) return json(400, { error: "You cannot add yourself." });
      user.friends = user.friends || [];
      if (!user.friends.includes(target.id)) {
        user.friends.push(target.id);
        scheduleSave();
      }
      return json(200, { user: sanitizeUser(user), added: sanitizePublicUser(target) });
    }

    // ---- Tournaments ----
    if (pathname === "/api/tournaments" && req.method === "GET") {
      const user = getAuthedUser(req);
      const list = getDb()
        .tournaments.slice()
        .sort((a, b) => b.createdAt - a.createdAt)
        .map((t) => ({
          ...t,
          isCreator: user ? t.creatorId === user.id : false,
          hasJoined: user ? t.participants.some((p) => p.userId === user.id) : false
        }));
      return json(200, { tournaments: list });
    }

    if (pathname === "/api/tournaments" && req.method === "POST") {
      const user = getAuthedUser(req);
      if (!user) return json(401, { error: "Sign in to create a tournament." });
      const body = await readBody(req);
      const title = String(body.title || "").trim().slice(0, 60);
      if (title.length < 3) return json(400, { error: "Tournament title must be at least 3 characters." });
      const maxPlayers = Math.max(4, Math.min(16, Number(body.maxPlayers) || 8));

      const tour = {
        id: randomId("trn"),
        title,
        creatorId: user.id,
        creatorName: user.username,
        division: String(body.division || "all"),
        status: "open", // open | active | completed
        round: 0,
        maxPlayers,
        participants: [{ userId: user.id, name: user.username, points: 0, wins: 0, eliminated: false }],
        winnerName: null,
        createdAt: Date.now()
      };
      getDb().tournaments.unshift(tour);
      scheduleSave();
      return json(201, { tournament: { ...tour, isCreator: true, hasJoined: true } });
    }

    const trnJoinMatch = pathname.match(/^\/api\/tournaments\/([^/]+)\/join$/);
    if (trnJoinMatch && req.method === "POST") {
      const user = getAuthedUser(req);
      if (!user) return json(401, { error: "Sign in required" });
      const tour = getDb().tournaments.find((t) => t.id === trnJoinMatch[1]);
      if (!tour) return json(404, { error: "Tournament not found" });
      if (tour.status !== "open") return json(400, { error: "Tournament is no longer open for registration." });
      if (tour.participants.some((p) => p.userId === user.id)) {
        return json(400, { error: "You have already joined this tournament." });
      }
      if (tour.participants.length >= tour.maxPlayers) {
        return json(400, { error: "Tournament is full." });
      }
      tour.participants.push({ userId: user.id, name: user.username, points: 0, wins: 0, eliminated: false });
      scheduleSave();
      return json(200, { tournament: { ...tour, isCreator: tour.creatorId === user.id, hasJoined: true } });
    }

    const trnStartMatch = pathname.match(/^\/api\/tournaments\/([^/]+)\/start$/);
    if (trnStartMatch && req.method === "POST") {
      const user = getAuthedUser(req);
      if (!user) return json(401, { error: "Sign in required" });
      const tour = getDb().tournaments.find((t) => t.id === trnStartMatch[1]);
      if (!tour) return json(404, { error: "Tournament not found" });
      if (tour.creatorId !== user.id) return json(403, { error: "Only the tournament creator can start it." });
      if (tour.participants.length < 2) return json(400, { error: "Need at least 2 participants to start." });
      tour.status = "active";
      tour.round = 1;
      scheduleSave();
      return json(200, { tournament: { ...tour, isCreator: true, hasJoined: true } });
    }

    const trnAdvanceMatch = pathname.match(/^\/api\/tournaments\/([^/]+)\/advance$/);
    if (trnAdvanceMatch && req.method === "POST") {
      const user = getAuthedUser(req);
      if (!user) return json(401, { error: "Sign in required" });
      const tour = getDb().tournaments.find((t) => t.id === trnAdvanceMatch[1]);
      if (!tour) return json(404, { error: "Tournament not found" });
      if (tour.creatorId !== user.id) return json(403, { error: "Only the creator can advance rounds." });
      if (tour.status !== "active") return json(400, { error: "Tournament is not active." });

      const active = tour.participants.filter((p) => !p.eliminated);
      active.forEach((p) => {
        const u = findUserById(p.userId);
        const bonus = u ? Math.round((u.stats?.bestWpm || 40) * 0.6 + Math.random() * 20) : Math.round(Math.random() * 40);
        p.points += bonus;
      });
      active.sort((a, b) => b.points - a.points);

      if (active.length <= 2) {
        active[0].wins += 1;
        for (let i = 1; i < active.length; i++) active[i].eliminated = true;
        tour.status = "completed";
        tour.winnerName = active[0].name;
      } else {
        const cut = Math.ceil(active.length / 2);
        for (let i = cut; i < active.length; i++) active[i].eliminated = true;
        tour.round += 1;
      }
      scheduleSave();
      return json(200, { tournament: { ...tour, isCreator: true, hasJoined: true } });
    }

    // ---- Active Public Lobbies ----
    if (pathname === "/api/lobbies" && req.method === "GET") {
      const list = Array.from(rooms.values())
        .filter((r) => r.phase === "waiting" && r.isPublic)
        .map((r) => ({
          code: r.code,
          hostName: r.hostName,
          difficulty: r.difficulty,
          theme: r.theme,
          playerCount: r.players.size,
          maxPlayers: 5
        }));
      return json(200, { lobbies: list });
    }

    json(404, { error: "Not found" });
  } catch (err) {
    console.error("HTTP error:", err);
    json(500, { error: err.message || "Internal server error" });
  }
}

// ---------- Creator-Controlled WebSocket Multiplayer ----------
function createRoom({ code, hostId, hostName, isPublic = false, difficulty = "medium", theme = "rainy", fillWithBots = true }) {
  return {
    code,
    hostId,
    hostName,
    isPublic,
    difficulty,
    theme,
    fillWithBots,
    phase: "waiting", // waiting | countdown | racing | finished
    passage: PASSAGES[Math.floor(Math.random() * PASSAGES.length)],
    players: new Map(), // clientId -> player
    kickedUserIds: new Set(),
    bots: [],
    countdownTimers: [],
    broadcastTimer: null,
    raceStartAt: 0,
    createdAt: Date.now()
  };
}

function serializeRoom(room) {
  const humans = Array.from(room.players.values()).map((p) => ({
    id: p.id,
    userId: p.userId,
    name: p.name,
    carId: p.carId,
    division: p.division || "Bronze",
    isPro: Boolean(p.isPro),
    isHost: p.id === room.hostId,
    isBot: false,
    progress: p.progress,
    wpm: p.wpm,
    braking: p.braking,
    finishTime: p.finishTime
  }));
  const bots = room.bots.map((b) => ({
    id: b.id,
    userId: null,
    name: b.name,
    carId: b.carId,
    division: "Bot",
    isPro: false,
    isHost: false,
    isBot: true,
    progress: b.progress,
    wpm: b.wpm,
    braking: b.braking,
    finishTime: b.finishTime
  }));
  return {
    code: room.code,
    hostId: room.hostId,
    hostName: room.hostName,
    isPublic: room.isPublic,
    fillWithBots: room.fillWithBots,
    phase: room.phase,
    difficulty: room.difficulty,
    theme: room.theme,
    passage: room.passage,
    racers: [...humans, ...bots].slice(0, 5),
    serverTime: Date.now()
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

function clearRoomTimers(room) {
  if (room.broadcastTimer) {
    clearInterval(room.broadcastTimer);
    room.broadcastTimer = null;
  }
  room.countdownTimers.forEach((id) => clearTimeout(id));
  room.countdownTimers = [];
}

function fillBots(room) {
  room.bots = [];
  if (!room.fillWithBots) return;
  const needed = Math.max(0, 5 - room.players.size);
  const diffSpeeds = {
    easy: [34, 52],
    medium: [52, 78],
    pro: [76, 106],
    legend: [100, 132]
  };
  const [min, max] = diffSpeeds[room.difficulty] || diffSpeeds.medium;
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

function startRoomRace(room) {
  if (room.phase !== "waiting") return;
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
        const dt = Math.min(0.15, (now - lastTick) / 1000);
        lastTick = now;
        const elapsed = (now - room.raceStartAt) / 1000;

        for (const b of room.bots) {
          if (b.finishTime !== null) continue;
          const wobble = Math.sin(elapsed * 1.15 + b.wobblePhase) * 6.5;
          b.wpm = Math.max(20, b.baseWpm + wobble);
          const cps = (b.wpm * 5) / 60;
          b.progress = Math.min(1, b.progress + (cps / room.passage.length) * dt);
          if (b.progress >= 1) b.finishTime = elapsed;
        }

        const allHumansFinished =
          room.players.size === 0 ||
          Array.from(room.players.values()).every((p) => p.finishTime !== null);
        const allBotsFinished = room.bots.every((b) => b.finishTime !== null);
        const timedOut = elapsed >= 300;

        if ((allHumansFinished && allBotsFinished) || timedOut) {
          room.phase = "finished";
          broadcast(room, { type: "state", room: serializeRoom(room) });
          clearRoomTimers(room);
          return;
        }

        broadcast(room, { type: "state", room: serializeRoom(room) });
      }, 80);
    }, 1800)
  );
}

function removePlayerFromRoom(ws, reason = "left") {
  const room = ws.room;
  if (!room) return;
  room.players.delete(ws.clientId);
  ws.room = null;

  if (room.players.size === 0) {
    clearRoomTimers(room);
    rooms.delete(room.code);
    return;
  }

  // Promote next remaining human if host left while waiting
  if (room.hostId === ws.clientId) {
    const next = room.players.values().next().value;
    if (next) {
      room.hostId = next.id;
      room.hostName = next.name;
    }
  }

  broadcast(room, { type: "state", room: serializeRoom(room), notice: reason === "kicked" ? "A participant was removed by the host." : undefined });
}

const server = http.createServer(handleHttp);
const wss = new WebSocketServer({ server });

wss.on("connection", (ws) => {
  ws.clientId = `p_${clientSeq++}`;
  ws.room = null;
  ws.msgWindowStart = Date.now();
  ws.msgCount = 0;
  ws.send(JSON.stringify({ type: "welcome", clientId: ws.clientId }));

  ws.on("message", (raw) => {
    const now = Date.now();
    if (now - ws.msgWindowStart >= 1000) {
      ws.msgWindowStart = now;
      ws.msgCount = 0;
    }
    ws.msgCount += 1;
    if (ws.msgCount > 35) {
      return;
    }

    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    const sendErr = (text) => {
      if (ws.readyState === 1) ws.send(JSON.stringify({ type: "error", message: text }));
    };

    const userRecord = msg.token ? findUserFromToken(msg.token) : null;

    // Create a brand new creator-controlled room
    if (msg.type === "create_room") {
      removePlayerFromRoom(ws);
      const code = randomRoomCode();
      const playerName = userRecord?.username || String(msg.name || "Host").slice(0, 18);
      const carId = userRecord?.equippedCar || String(msg.carId || "coral_gt");
      const division = userRecord ? getDivisionForPoints(userRecord.leaguePoints || 0).name : "Guest";

      const room = createRoom({
        code,
        hostId: ws.clientId,
        hostName: playerName,
        isPublic: Boolean(msg.isPublic),
        difficulty: String(msg.difficulty || "medium"),
        theme: String(msg.theme || "rainy"),
        fillWithBots: msg.fillWithBots !== false
      });

      const player = {
        id: ws.clientId,
        userId: userRecord?.id || null,
        ws,
        name: playerName,
        carId,
        division,
        isPro: Boolean(userRecord?.isPro ?? msg.isPro),
        progress: 0,
        wpm: 0,
        braking: false,
        finishTime: null
      };

      room.players.set(ws.clientId, player);
      rooms.set(code, room);
      ws.room = room;

      ws.send(JSON.stringify({ type: "lobby_joined", clientId: ws.clientId, room: serializeRoom(room) }));
      return;
    }

    // Join an existing room by code
    if (msg.type === "join_room") {
      const code = String(msg.roomCode || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!code || code.length < 4) {
        return sendErr("Enter a valid 4-character race invitation code.");
      }
      const room = rooms.get(code);
      if (!room) {
        return sendErr(`No active lobby found with code "${code}".`);
      }
      if (room.phase !== "waiting") {
        return sendErr("That race has already started.");
      }
      if (room.players.size >= 5) {
        return sendErr("That race lobby is full (5/5 players).");
      }
      if (userRecord && room.kickedUserIds.has(userRecord.id)) {
        return sendErr("You were removed from this lobby by the host.");
      }
      if (userRecord && Array.from(room.players.values()).some((p) => p.userId === userRecord.id)) {
        return sendErr("You are already in this race lobby.");
      }

      removePlayerFromRoom(ws);

      const player = {
        id: ws.clientId,
        userId: userRecord?.id || null,
        ws,
        name: userRecord?.username || String(msg.name || "Driver").slice(0, 18),
        carId: userRecord?.equippedCar || String(msg.carId || "coral_gt"),
        division: userRecord ? getDivisionForPoints(userRecord.leaguePoints || 0).name : "Guest",
        isPro: Boolean(userRecord?.isPro ?? msg.isPro),
        progress: 0,
        wpm: 0,
        braking: false,
        finishTime: null
      };

      room.players.set(ws.clientId, player);
      ws.room = room;

      ws.send(JSON.stringify({ type: "lobby_joined", clientId: ws.clientId, room: serializeRoom(room) }));
      broadcast(room, { type: "state", room: serializeRoom(room) });
      return;
    }

    // Creator-only: kick a participant before the race starts
    if (msg.type === "kick_player") {
      const room = ws.room;
      if (!room) return sendErr("You are not in a lobby.");
      if (room.hostId !== ws.clientId) {
        return sendErr("Unauthorized: Only the race creator can remove participants.");
      }
      if (room.phase !== "waiting") {
        return sendErr("Cannot modify participants after the race has started.");
      }
      const targetId = String(msg.targetId || "");
      if (targetId === ws.clientId) return sendErr("You cannot remove yourself.");
      const target = room.players.get(targetId);
      if (!target) return sendErr("Participant not found in lobby.");

      if (target.userId) room.kickedUserIds.add(target.userId);
      room.players.delete(targetId);
      target.ws.room = null;
      if (target.ws.readyState === 1) {
        target.ws.send(JSON.stringify({ type: "kicked", message: "You were removed from the lobby by the race creator." }));
      }
      broadcast(room, { type: "state", room: serializeRoom(room) });
      return;
    }

    // Creator-only: toggle fill empty slots with AI bots
    if (msg.type === "toggle_bots") {
      const room = ws.room;
      if (!room) return sendErr("You are not in a lobby.");
      if (room.hostId !== ws.clientId) {
        return sendErr("Unauthorized: Only the race creator can change lobby settings.");
      }
      if (room.phase !== "waiting") {
        return sendErr("Cannot change settings after the race has started.");
      }
      room.fillWithBots = Boolean(msg.fillWithBots);
      broadcast(room, { type: "state", room: serializeRoom(room) });
      return;
    }

    // Creator-only: start the race
    if (msg.type === "start_room") {
      const room = ws.room;
      if (!room) return sendErr("You are not in a lobby.");
      if (room.hostId !== ws.clientId) {
        return sendErr("Unauthorized: Only the race creator can start the race.");
      }
      if (room.phase !== "waiting") {
        return sendErr("Race has already started.");
      }
      if (room.players.size < 1) {
        return sendErr("No players in lobby.");
      }
      startRoomRace(room);
      return;
    }

    // Live movement updates (rate-bounded & monotonic anti-cheat)
    if (msg.type === "progress" && ws.room && ws.room.phase === "racing") {
      const p = ws.room.players.get(ws.clientId);
      if (!p || p.finishTime !== null) return;
      const dtSec = Math.max(0.05, Math.min(2, (now - (p.lastProgressAt || ws.room.raceStartAt || now)) / 1000));
      p.lastProgressAt = now;
      const passageLen = Math.max(40, ws.room.passage?.length || 160);
      // Max plausible burst (~240 WPM with nitro/power headroom)
      const maxDelta = Math.max(0.08, ((240 * 5) / 60 / passageLen) * dtSec * 1.6);
      const requested = Math.max(0, Math.min(1, Number(msg.progress) || 0));
      p.progress = Math.max(p.progress, Math.min(1, Math.min(requested, p.progress + maxDelta)));
      p.wpm = Math.max(0, Math.min(220, Number(msg.wpm) || 0));
      p.braking = Boolean(msg.braking);
      return;
    }

    if (msg.type === "finish" && ws.room && ws.room.phase === "racing") {
      const p = ws.room.players.get(ws.clientId);
      if (!p || p.finishTime !== null) return;
      if (p.progress < 0.85) return;
      const serverElapsed = Math.max(2, (now - (ws.room.raceStartAt || now)) / 1000);
      p.progress = 1;
      p.wpm = Math.max(0, Math.min(220, Number(msg.wpm) || 0));
      p.braking = false;
      p.finishTime = Number(serverElapsed.toFixed(2));
      broadcast(ws.room, { type: "state", room: serializeRoom(ws.room) });
      return;
    }

    if (msg.type === "leave") {
      removePlayerFromRoom(ws);
    }
  });

  ws.on("close", () => removePlayerFromRoom(ws));
});

server.listen(PORT, HOST, () => {
  console.log(`TypeRush Arena Server listening on http://${HOST}:${PORT} (ws://${HOST}:${PORT})`);
});
