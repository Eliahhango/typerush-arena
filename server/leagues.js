// Competitive divisions, promotion/demotion, and league point calculations

export const DIVISIONS = [
  { id: "bronze", name: "Bronze", minPoints: 0, maxPoints: 199, color: "#cd7f32" },
  { id: "silver", name: "Silver", minPoints: 200, maxPoints: 499, color: "#cbd5e1" },
  { id: "gold", name: "Gold", minPoints: 500, maxPoints: 899, color: "#fbbf24" },
  { id: "platinum", name: "Platinum", minPoints: 900, maxPoints: 1399, color: "#38bdf8" },
  { id: "diamond", name: "Diamond", minPoints: 1400, maxPoints: 1999, color: "#a855f7" },
  { id: "apex", name: "Apex", minPoints: 2000, maxPoints: Infinity, color: "#2dd4bf" }
];

export function getDivisionForPoints(points = 0) {
  const safe = Math.max(0, Math.round(points));
  for (let i = DIVISIONS.length - 1; i >= 0; i--) {
    if (safe >= DIVISIONS[i].minPoints) return DIVISIONS[i];
  }
  return DIVISIONS[0];
}

export function getNextDivision(currentId) {
  const idx = DIVISIONS.findIndex((d) => d.id === currentId);
  if (idx === -1 || idx === DIVISIONS.length - 1) return null;
  return DIVISIONS[idx + 1];
}

export function calculateLeagueDelta({ place, wpm, accuracy, isOnline }) {
  const placePts = [36, 22, 10, -4, -12][Math.max(0, Math.min(4, place - 1))] ?? 0;
  const speedBonus = Math.round(Math.min(18, Math.max(0, (wpm - 30) * 0.25)));
  const accBonus = accuracy >= 96 ? 6 : accuracy >= 90 ? 2 : accuracy < 75 ? -6 : 0;
  const modeBonus = isOnline ? 6 : 0;
  return placePts + speedBonus + accBonus + modeBonus;
}

export function sanitizeUser(user) {
  const division = getDivisionForPoints(user.leaguePoints || 0);
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    isPro: Boolean(user.isPro),
    cash: user.cash ?? 1000,
    xp: user.xp ?? 0,
    leaguePoints: user.leaguePoints ?? 0,
    division: division.id,
    divisionName: division.name,
    divisionColor: division.color,
    ownedCars: user.ownedCars || ["coral_gt"],
    equippedCar: user.equippedCar || "coral_gt",
    friends: user.friends || [],
    achievements: user.achievements || [],
    stats: {
      races: user.stats?.races ?? 0,
      wins: user.stats?.wins ?? 0,
      losses: user.stats?.losses ?? 0,
      bestWpm: user.stats?.bestWpm ?? 0,
      avgWpm: user.stats?.avgWpm ?? 0,
      avgAccuracy: user.stats?.avgAccuracy ?? 100,
      maxStreak: user.stats?.maxStreak ?? 0
    },
    createdAt: user.createdAt
  };
}

export function sanitizePublicUser(user) {
  const division = getDivisionForPoints(user.leaguePoints || 0);
  return {
    id: user.id,
    username: user.username,
    isPro: Boolean(user.isPro),
    xp: user.xp ?? 0,
    leaguePoints: user.leaguePoints ?? 0,
    division: division.id,
    divisionName: division.name,
    divisionColor: division.color,
    equippedCar: user.equippedCar || "coral_gt",
    stats: {
      races: user.stats?.races ?? 0,
      wins: user.stats?.wins ?? 0,
      losses: user.stats?.losses ?? 0,
      bestWpm: user.stats?.bestWpm ?? 0,
      avgWpm: user.stats?.avgWpm ?? 0,
      avgAccuracy: user.stats?.avgAccuracy ?? 100,
      maxStreak: user.stats?.maxStreak ?? 0
    }
  };
}
