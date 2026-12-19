// Atomic JSON-backed database for TypeRush Arena (zero external DB dependencies)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "data");
const DB_PATH = path.join(DATA_DIR, "db.json");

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

function ensureLoaded() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, "utf8");
      const parsed = JSON.parse(raw);
      db = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        races: Array.isArray(parsed.races) ? parsed.races : [],
        stories: Array.isArray(parsed.stories) ? parsed.stories : [],
        tournaments: Array.isArray(parsed.tournaments) ? parsed.tournaments : []
      };
    } catch {
      db = defaultDb();
    }
  } else {
    flushDb();
  }
}

export function flushDb() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
    fs.renameSync(tmp, DB_PATH);
  } catch (err) {
    console.error("Failed to persist database:", err);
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

ensureLoaded();
