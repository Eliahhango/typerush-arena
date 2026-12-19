// Persistent atomic JSON-backed storage for TypeRush Arena
// Honors DATA_DIR or Railway's RAILWAY_VOLUME_MOUNT_PATH so data survives redeploys.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR =
  process.env.DATA_DIR ||
  process.env.RAILWAY_VOLUME_MOUNT_PATH ||
  path.join(__dirname, "data");
const DB_PATH = path.join(DATA_DIR, "db.json");
const BACKUP_PATH = path.join(DATA_DIR, "db.backup.json");

function defaultDb() {
  return {
    users: [],
    races: [],
    stories: [],
    tournaments: []
  };
}

let db = defaultDb();
let saveTimer = null;

function parseDbFile(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  const parsed = JSON.parse(raw);
  return {
    users: Array.isArray(parsed.users) ? parsed.users : [],
    races: Array.isArray(parsed.races) ? parsed.races : [],
    stories: Array.isArray(parsed.stories) ? parsed.stories : [],
    tournaments: Array.isArray(parsed.tournaments) ? parsed.tournaments : []
  };
}

function ensureLoaded() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DB_PATH)) {
    try {
      db = parseDbFile(DB_PATH);
      return;
    } catch (err) {
      console.error("[DB] Primary db.json unreadable, attempting backup:", err.message);
    }
  }
  if (fs.existsSync(BACKUP_PATH)) {
    try {
      db = parseDbFile(BACKUP_PATH);
      flushDb();
      return;
    } catch (err) {
      console.error("[DB] Backup unreadable, starting fresh:", err.message);
    }
  }
  flushDb();
}

export function flushDb() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const serialized = JSON.stringify(db, null, 2);
    const tmp = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmp, serialized, "utf8");
    if (fs.existsSync(DB_PATH)) {
      try {
        fs.copyFileSync(DB_PATH, BACKUP_PATH);
      } catch {
        // non-fatal backup error
      }
    }
    fs.renameSync(tmp, DB_PATH);
  } catch (err) {
    console.error("[DB] Failed to persist database:", err);
  }
}

export function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    flushDb();
  }, 150);
}

export function getDb() {
  return db;
}

export function getStorageInfo() {
  return {
    dataDir: DATA_DIR,
    dbPath: DB_PATH,
    isPersistentVolume: Boolean(process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH)
  };
}

// Flush pending writes cleanly on process shutdown
for (const sig of ["SIGTERM", "SIGINT"]) {
  process.on(sig, () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    flushDb();
    process.exit(0);
  });
}

ensureLoaded();
console.log(
  `[DB] Storage ready at ${DB_PATH} (persistentVolume=${Boolean(
    process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH
  )})`
);
