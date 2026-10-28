import { Player } from '../../src/types/game';

export interface BotMoveResult {
  r: number;
  c: number;
  num: number;
}

export class BotService {
  /**
   * Intelligently selects the next Bingo number for an AI bot to call.
   * Prioritizes unmarked numbers on the bot's board that have not yet been drawn.
   */
  public static selectBotMove(bot: Player, drawnNumbers: number[]): BotMoveResult | null {
    const unmarkedCoords: { r: number; c: number }[] = [];

    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (!bot.marked[r][c]) {
          unmarkedCoords.push({ r, c });
        }
      }
    }

    if (unmarkedCoords.length === 0) return null;

    const availableNumbers = unmarkedCoords.filter(
      coord => !drawnNumbers.includes(bot.board[coord.r][coord.c])
    );

    const chosenCoord = availableNumbers.length > 0
      ? availableNumbers[Math.floor(Math.random() * availableNumbers.length)]
      : unmarkedCoords[Math.floor(Math.random() * unmarkedCoords.length)];

    const chosenNum = bot.board[chosenCoord.r][chosenCoord.c];

    return {
      r: chosenCoord.r,
      c: chosenCoord.c,
      num: chosenNum
    };
  }

  /**
   * Generates a unique bot name that doesn't collide with existing bots.
   */
  public static getNextBotName(existingPlayers: Player[]): string {
    const existingNames = new Set(existingPlayers.filter(p => p.isBot).map(p => p.name));
    let botNumber = 1;
    while (existingNames.has(`Bot ${botNumber}`)) {
      botNumber++;
    }
    return `Bot ${botNumber}`;
  }
}
