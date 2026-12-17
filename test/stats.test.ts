import assert from 'node:assert';
import { statsManager, getLevelInfo } from '../src/utils/stats';

function runStatsTests() {
  console.log('==================================================');
  console.log('BINGO ROYALE XP, LEVELS & DAILY STREAK TEST SUITE');
  console.log('==================================================\n');

  statsManager.reset();
  const initial = statsManager.get();
  assert.strictEqual(initial.xp, 0, 'Initial XP must be 0');
  assert.strictEqual(getLevelInfo(0).tier, 'Rookie', '0 XP must be Rookie');
  assert.strictEqual(getLevelInfo(0).level, 1, '0 XP must be Lv.1');

  // Record a winning match with 5 lines
  const afterWin = statsManager.recordMatch(true, 5);
  assert(afterWin.xp >= 300, `Expected >= 300 XP after win with 5 lines, got ${afterWin.xp}`);
  assert.strictEqual(afterWin.dailyStreak, 1, 'First play must set dailyStreak to 1');
  assert.strictEqual(afterWin.matchesWon, 1, 'Win count must increment');

  // Verify level progression tiers
  assert.strictEqual(getLevelInfo(250).tier, 'Rookie', '250 XP must be Rookie');
  assert.strictEqual(getLevelInfo(500).tier, 'Pro', '500 XP must be Pro');
  assert.strictEqual(getLevelInfo(500).level, 5, '500 XP must be Lv.5');
  assert.strictEqual(getLevelInfo(1500).tier, 'Grandmaster', '1500 XP must be Grandmaster');
  assert.strictEqual(getLevelInfo(1500).level, 10, '1500 XP must be Lv.10');

  statsManager.reset();
  assert.strictEqual(statsManager.get().xp, 0, 'Reset must restore XP to 0');

  console.log('✓ XP calculation, Rookie/Pro/Grandmaster tiers, and daily streak verified.');
}

runStatsTests();
