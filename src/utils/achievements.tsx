import React from 'react';
import { fastCache } from './cache';
import toast from 'react-hot-toast';
import { sound } from './sound';

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt?: number;
}

export const ALL_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first_win',
    title: 'First Victory',
    description: 'Win your very first Bingo round.',
    icon: '🥇'
  },
  {
    id: 'speed_demon',
    title: 'Speed Demon',
    description: 'Mark a number within 2 seconds of your turn starting.',
    icon: '⚡'
  },
  {
    id: 'win_streak_3',
    title: 'On Fire',
    description: 'Win 3 matches in a row.',
    icon: '🔥'
  },
  {
    id: 'double_diagonal',
    title: 'Corner Master',
    description: 'Complete both diagonal lines on your card.',
    icon: '🎯'
  },
  {
    id: 'bot_slayer',
    title: 'Bot Slayer',
    description: 'Win a room with 2 or more bots.',
    icon: '🤖'
  },
  {
    id: 'champion',
    title: 'Royale Champion',
    description: 'Win an entire multi-round match.',
    icon: '👑'
  }
];

const CACHE_KEY = 'bingo_achievements';

export const achievementManager = {
  getUnlockedMap(): Record<string, number> {
    return fastCache.get<Record<string, number>>(CACHE_KEY, {}) ?? {};
  },

  getAll(): Achievement[] {
    const unlocked = this.getUnlockedMap();
    return ALL_ACHIEVEMENTS.map(a => ({
      ...a,
      unlockedAt: unlocked[a.id]
    }));
  },

  isUnlocked(id: string): boolean {
    const unlocked = this.getUnlockedMap();
    return Boolean(unlocked[id]);
  },

  unlock(id: string): boolean {
    const unlocked = this.getUnlockedMap();
    if (unlocked[id]) return false; // already unlocked

    const achievement = ALL_ACHIEVEMENTS.find(a => a.id === id);
    if (!achievement) return false;

    unlocked[id] = Date.now();
    fastCache.set(CACHE_KEY, unlocked);

    // Audio & tactile celebration
    sound.playVictory();

    // Friendly celebration toast
    toast.custom((t) => (
      <div className={`${t.visible ? 'animate-enter' : 'animate-leave'} flex items-center gap-3 p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/20 via-panel to-purple-500/20 border-2 border-arcade-amber arcade-shadow-lg text-fg-base max-w-sm w-full select-none font-sans`}>
        <div className="w-10 h-10 rounded-xl bg-arcade-amber text-black border-2 border-fg-base flex items-center justify-center text-xl shrink-0 arcade-shadow-sm">
          {achievement.icon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-mono font-black uppercase text-arcade-amber tracking-wider">
            Achievement Unlocked!
          </div>
          <div className="text-sm font-black uppercase leading-tight truncate">
            {achievement.title}
          </div>
          <div className="text-[11px] font-mono opacity-70 truncate">
            {achievement.description}
          </div>
        </div>
      </div>
    ), { duration: 4000, id: `achieve-${id}` });

    return true;
  },

  getProgress(id: string, stats: { matchesPlayed: number; matchesWon: number; currentStreak: number; bestStreak: number; linesCompleted: number }): { current: number; max: number; label: string } | null {
    switch (id) {
      case 'first_win':
        return { current: Math.min(1, stats.matchesWon), max: 1, label: `${Math.min(1, stats.matchesWon)}/1 Win` };
      case 'win_streak_3':
        return { current: Math.min(3, stats.bestStreak), max: 3, label: `${Math.min(3, stats.bestStreak)}/3 Streak` };
      case 'champion':
        return { current: Math.min(1, stats.matchesWon), max: 1, label: `${Math.min(1, stats.matchesWon)}/1 Win` };
      case 'double_diagonal':
        return { current: Math.min(2, Math.floor(stats.linesCompleted / 5)), max: 2, label: `${Math.min(2, Math.floor(stats.linesCompleted / 5))}/2 Lines` };
      case 'bot_slayer':
        return { current: stats.matchesWon > 0 ? 1 : 0, max: 1, label: `${stats.matchesWon > 0 ? 1 : 0}/1 Win` };
      default:
        return null;
    }
  }
};
