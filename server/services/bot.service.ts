import { Player } from '../../src/types/game';

export interface BotMoveResult {
  r: number;
  c: number;
  num: number;
}

export class BotService {
  /**
   * Intelligently selects the next Bingo number for an AI bot to call.
   * Prioritizes moves that complete or advance lines (rows, columns, diagonals).
   */
  public static selectBotMove(bot: Player, drawnNumbers: number[]): BotMoveResult | null {
    const candidateCoords: { r: number; c: number; num: number; weight: number }[] = [];

    const getLineScore = (markedCount: number): number => {
      if (markedCount === 4) return 120; // 1 away from completing a line! Highest urgency
      if (markedCount === 3) return 35;
      if (markedCount === 2) return 12;
      if (markedCount === 1) return 4;
      return 1;
    };

    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const num = bot.board[r][c];
        if (!drawnNumbers.includes(num)) {
          let weight = 0;

          // 1. Evaluate Row r
          let rowMarked = 0;
          for (let col = 0; col < 5; col++) {
            if (bot.marked[r][col]) rowMarked++;
          }
          weight += getLineScore(rowMarked);

          // 2. Evaluate Col c
          let colMarked = 0;
          for (let row = 0; row < 5; row++) {
            if (bot.marked[row][c]) colMarked++;
          }
          weight += getLineScore(colMarked);

          // 3. Evaluate Main Diagonal (r === c)
          if (r === c) {
            let diagMarked = 0;
            for (let i = 0; i < 5; i++) {
              if (bot.marked[i][i]) diagMarked++;
            }
            weight += getLineScore(diagMarked);
          }

          // 4. Evaluate Anti Diagonal (r + c === 4)
          if (r + c === 4) {
            let antiMarked = 0;
            for (let i = 0; i < 5; i++) {
              if (bot.marked[i][4 - i]) antiMarked++;
            }
            weight += getLineScore(antiMarked);
          }

          // Add slight natural variance (0-4 points)
          weight += Math.random() * 4;

          candidateCoords.push({ r, c, num, weight });
        }
      }
    }

    if (candidateCoords.length === 0) return null;

    candidateCoords.sort((a, b) => b.weight - a.weight);
    const best = candidateCoords[0];

    return {
      r: best.r,
      c: best.c,
      num: best.num
    };
  }

  /**
   * Generates a unique bot name that doesn't collide with existing players.
   */
  public static getNextBotName(existingPlayers: Player[]): string {
    const existingNames = new Set(existingPlayers.map(p => p.name.toLowerCase()));
    const arcadeBotNames = [
      'RoboKing 🤖',
      'CyberPulse ⚡',
      'PixelKnight 🛡️',
      'LuckyStrike 🍀',
      'RetroByte 👾',
      'TurboDash 🚀'
    ];

    for (const name of arcadeBotNames) {
      if (!existingNames.has(name.toLowerCase())) {
        return name;
      }
    }

    let botNumber = 1;
    while (existingNames.has(`bot ${botNumber}`)) {
      botNumber++;
    }
    return `Bot ${botNumber}`;
  }
}
