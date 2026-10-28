import crypto from 'crypto';
import { ChatMessage } from '../../src/types/game';

export class ChatService {
  /**
   * Sanitizes user input and creates a structured ChatMessage object.
   * Returns null if the text is invalid or empty.
   */
  public static sanitizeAndCreateMessage(
    senderName: string,
    rawText: unknown,
    maxLength: number = 150
  ): ChatMessage | null {
    if (typeof rawText !== 'string') return null;

    // Strip HTML tags and encode entities
    const sanitized = rawText
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;')
      .trim()
      .slice(0, maxLength);

    if (!sanitized) return null;

    return {
      id: crypto.randomUUID(),
      sender: senderName,
      text: sanitized,
      timestamp: Date.now()
    };
  }
}
