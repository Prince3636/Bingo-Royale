import { fastCache } from './cache';

export interface PlayerStats {
  matchesPlayed: number;
  matchesWon: number;
  currentStreak: number;
  bestStreak: number;
  linesCompleted: number;
  xp: number;
  dailyStreak: number;
  lastPlayedDate: string;
}

export type LevelTier = 'Rookie' | 'Pro' | 'Grandmaster';

export interface LevelInfo {
  level: number;
  tier: LevelTier;
  badge: string;
  xp: number;
  nextLevelXp: number;
  progressPct: number;
}

const DEFAULT_STATS: PlayerStats = {
  matchesPlayed: 0,
  matchesWon: 0,
  currentStreak: 0,
  bestStreak: 0,
  linesCompleted: 0,
  xp: 0,
  dailyStreak: 0,
  lastPlayedDate: ''
};

const STATS_KEY = 'bingo_player_stats';

function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLevelInfo(rawXp: number = 0): LevelInfo {
  const xp = Math.max(0, Math.floor(rawXp));

  if (xp < 500) {
    const level = Math.floor(xp / 125) + 1; // Lv 1..4
    const floorXp = (level - 1) * 125;
    const nextLevelXp = level * 125;
    return {
      level,
      tier: 'Rookie',
      badge: '🥉',
      xp,
      nextLevelXp,
      progressPct: Math.min(100, Math.round(((xp - floorXp) / 125) * 100))
    };
  }

  if (xp < 1500) {
    const level = Math.floor((xp - 500) / 200) + 5; // Lv 5..9
    const floorXp = 500 + (level - 5) * 200;
    const nextLevelXp = floorXp + 200;
    return {
      level,
      tier: 'Pro',
      badge: '🥈',
      xp,
      nextLevelXp,
      progressPct: Math.min(100, Math.round(((xp - floorXp) / 200) * 100))
    };
  }

  const level = Math.floor((xp - 1500) / 350) + 10; // Lv 10+
  const floorXp = 1500 + (level - 10) * 350;
  const nextLevelXp = floorXp + 350;
  return {
    level,
    tier: 'Grandmaster',
    badge: '👑',
    xp,
    nextLevelXp,
    progressPct: Math.min(100, Math.round(((xp - floorXp) / 350) * 100))
  };
}

export const statsManager = {
  get(): PlayerStats {
    const stored = fastCache.get<Partial<PlayerStats>>(STATS_KEY, DEFAULT_STATS);
    return { ...DEFAULT_STATS, ...(stored || {}) };
  },

  recordMatch(isWinner: boolean, lines: number): PlayerStats & { xpEarned: number } {
    const current = this.get();
    const newStreak = isWinner ? current.currentStreak + 1 : 0;
    const bestStreak = Math.max(current.bestStreak, newStreak);

    const today = getLocalDateString();
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterday = getLocalDateString(yesterdayDate);

    let dailyStreak = current.dailyStreak;
    let dailyBonusXp = 0;

    if (current.lastPlayedDate !== today) {
      if (current.lastPlayedDate === yesterday) {
        dailyStreak = Math.max(1, current.dailyStreak + 1);
        dailyBonusXp = 25;
      } else {
        dailyStreak = 1;
        dailyBonusXp = 10;
      }
    }

    const cleanLines = Math.max(0, lines);
    const xpEarned = 50 + cleanLines * 20 + (isWinner ? 150 : 0) + dailyBonusXp;

    const updated: PlayerStats = {
      matchesPlayed: current.matchesPlayed + 1,
      matchesWon: current.matchesWon + (isWinner ? 1 : 0),
      currentStreak: newStreak,
      bestStreak,
      linesCompleted: current.linesCompleted + cleanLines,
      xp: current.xp + xpEarned,
      dailyStreak,
      lastPlayedDate: today
    };

    fastCache.set(STATS_KEY, updated);
    return { ...updated, xpEarned };
  },

  reset(): PlayerStats {
    fastCache.set(STATS_KEY, DEFAULT_STATS);
    return DEFAULT_STATS;
  }
};
