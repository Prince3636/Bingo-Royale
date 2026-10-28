import { logger } from '../logger';

export type TurnTimeoutCallback = (roomId: string, turnId: number, playerId: string) => Promise<void>;

export class TurnTimerService {
  private turnTimers: Map<string, NodeJS.Timeout> = new Map();
  private timeLimitSeconds: number;

  constructor(timeLimitSeconds: number = 15) {
    this.timeLimitSeconds = timeLimitSeconds;
  }

  public clearTimer(roomId: string): void {
    if (this.turnTimers.has(roomId)) {
      clearTimeout(this.turnTimers.get(roomId)!);
      this.turnTimers.delete(roomId);
    }
  }

  public scheduleTimer(
    roomId: string,
    turnId: number,
    playerId: string,
    onTimeout: TurnTimeoutCallback
  ): void {
    this.clearTimer(roomId);

    const timer = setTimeout(() => {
      onTimeout(roomId, turnId, playerId).catch(err => {
        logger.error('Error in TurnTimerService timeout handler', { roomId, error: String(err) });
      });
    }, this.timeLimitSeconds * 1000);

    this.turnTimers.set(roomId, timer);
  }

  public clearAll(): void {
    this.turnTimers.forEach(t => clearTimeout(t));
    this.turnTimers.clear();
  }
}
