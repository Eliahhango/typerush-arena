// REST API client for TypeRush Arena (automatically derives HTTP base from VITE_WS_URL)

function getApiBase() {
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL.replace(/\/$/, "");
  if (import.meta.env.VITE_WS_URL) {
    return import.meta.env.VITE_WS_URL
      .replace(/^wss:\/\//i, "https://")
      .replace(/^ws:\/\//i, "http://")
      .replace(/\/$/, "");
  }
  if (typeof window !== "undefined") {
    return `${window.location.protocol}//${window.location.hostname}:3001`;
  }
  return "http://127.0.0.1:3001";
}

export const API_BASE = getApiBase();
const TOKEN_KEY = "typerush_auth_token_v1";

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

async function request(path, { method = "GET", body, auth = true } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth) {
    const t = getToken();
    if (t) headers.Authorization = `Bearer ${t}`;
  }
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  health: () => request("/health", { auth: false }),
  register: (payload) => request("/api/auth/register", { method: "POST", body: payload, auth: false }),
  login: (payload) => request("/api/auth/login", { method: "POST", body: payload, auth: false }),
  me: () => request("/api/auth/me"),
  buyCar: (carId) => request("/api/garage/buy", { method: "POST", body: { carId } }),
  equipCar: (carId) => request("/api/garage/equip", { method: "POST", body: { carId } }),
  recordRace: (payload) => request("/api/races/record", { method: "POST", body: payload }),
  getHistory: () => request("/api/races/history"),
  getStories: () => request("/api/stories"),
  createStory: (payload) => request("/api/stories", { method: "POST", body: payload }),
  viewStory: (id) => request(`/api/stories/${id}/view`, { method: "POST" }),
  likeStory: (id) => request(`/api/stories/${id}/like`, { method: "POST" }),
  deleteStory: (id) => request(`/api/stories/${id}`, { method: "DELETE" }),
  getLeagues: () => request("/api/leagues"),
  getLeaderboard: (scope = "global") => request(`/api/leaderboards?scope=${encodeURIComponent(scope)}`),
  addFriend: (username) => request("/api/friends/add", { method: "POST", body: { username } }),
  getTournaments: () => request("/api/tournaments"),
  createTournament: (payload) => request("/api/tournaments", { method: "POST", body: payload }),
  joinTournament: (id) => request(`/api/tournaments/${id}/join`, { method: "POST" }),
  startTournament: (id) => request(`/api/tournaments/${id}/start`, { method: "POST" }),
  advanceTournament: (id) => request(`/api/tournaments/${id}/advance`, { method: "POST" }),
  getPublicLobbies: () => request("/api/lobbies")
};
