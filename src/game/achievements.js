// Unlockable achievement badges for TypeRush

export const ACHIEVEMENTS = [
  {
    id: "first_win",
    label: "First Victory",
    check: ({ place }) => place === 1
  },
  {
    id: "sharpshooter",
    label: "Sharpshooter (100%)",
    check: ({ accuracy }) => accuracy >= 99.99
  },
  {
    id: "speed_60",
    label: "Cruiser (60+ WPM)",
    check: ({ wpm }) => wpm >= 60
  },
  {
    id: "speed_90",
    label: "Speed Demon (90+ WPM)",
    check: ({ wpm }) => wpm >= 90
  },
  {
    id: "streak_50",
    label: "Streak Master (50x)",
    check: ({ maxStreak }) => maxStreak >= 50
  },
  {
    id: "collector",
    label: "Garage Collector (3 Cars)",
    check: ({ ownedCount }) => ownedCount >= 3
  },
  {
    id: "veteran",
    label: "Road Warrior (10 Races)",
    check: ({ totalRaces }) => totalRaces >= 10
  }
];

export function evaluateAchievements(existingIds = [], stats) {
  const existing = new Set(existingIds);
  const newlyUnlocked = [];
  for (const ach of ACHIEVEMENTS) {
    if (!existing.has(ach.id) && ach.check(stats)) {
      existing.add(ach.id);
      newlyUnlocked.push(ach);
    }
  }
  return {
    allIds: Array.from(existing),
    newlyUnlocked
  };
}
