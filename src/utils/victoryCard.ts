// Zero-dependency HTML5 Canvas Victory Card generator & Web Share / PNG download helper.
// Uses only local canvas drawing and system fonts so it works 100% offline.

import { LevelInfo } from './stats';

export interface VictoryCardOptions {
  playerName: string;
  avatar: string;
  levelInfo: LevelInfo;
  wins: number;
  dailyStreak: number;
  variantLabel: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function renderVictoryCardBlob(options: VictoryCardOptions): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      const width = 960;
      const height = 540;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }

      // 1. Arcade Gradient Backdrop
      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      bgGrad.addColorStop(0, '#090d16');
      bgGrad.addColorStop(0.55, '#160432');
      bgGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Decorative subtle 5x5 grid watermark on right
      ctx.save();
      ctx.globalAlpha = 0.08;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      const gridX = 640;
      const gridY = 120;
      const cell = 46;
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          ctx.strokeRect(gridX + c * (cell + 6), gridY + r * (cell + 6), cell, cell);
        }
      }
      ctx.restore();

      // 2. Outer Gold Border Frame
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 6;
      drawRoundedRect(ctx, 20, 20, width - 40, height - 40, 24);
      ctx.stroke();

      // 3. Header Pill
      ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
      drawRoundedRect(ctx, 56, 56, 360, 42, 12);
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 18px ui-monospace, monospace';
      ctx.fillText('🏆 BINGO ROYALE • CHAMPION', 76, 84);

      // 4. Winner Avatar & Name
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 56px system-ui, -apple-system, sans-serif';
      const displayName = `${options.avatar || '👑'} ${options.playerName}`.slice(0, 24);
      ctx.fillText(displayName, 56, 175);

      // 5. Level & Tier Badge
      ctx.fillStyle = '#10b981';
      ctx.font = 'bold 26px ui-monospace, monospace';
      ctx.fillText(
        `${options.levelInfo.badge} LV.${options.levelInfo.level} ${options.levelInfo.tier.toUpperCase()} • ${options.levelInfo.xp} XP`,
        56,
        228
      );

      // 6. Stats Pills Row
      const cards = [
        { label: 'TOTAL WINS', val: `${options.wins}` },
        { label: 'DAILY STREAK', val: `${options.dailyStreak} DAYS` },
        { label: 'MODE', val: options.variantLabel.toUpperCase() },
      ];

      cards.forEach((card, idx) => {
        const cx = 56 + idx * 282;
        const cy = 278;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
        drawRoundedRect(ctx, cx, cy, 260, 112, 16);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 15px ui-monospace, monospace';
        ctx.fillText(card.label, cx + 22, cy + 38);

        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
        ctx.fillText(card.val, cx + 22, cy + 84);
      });

      // 7. Footer Watermark / Game URL
      const originText =
        typeof window !== 'undefined' && window.location.protocol.startsWith('http')
          ? window.location.origin
          : 'Bingo Royale Multiplayer';

      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 18px ui-monospace, monospace';
      ctx.fillText(`Play Free: ${originText}`, 56, height - 58);

      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } catch {
      resolve(null);
    }
  });
}

export async function shareOrDownloadVictoryCard(
  options: VictoryCardOptions
): Promise<'shared' | 'downloaded' | 'failed'> {
  const blob = await renderVictoryCardBlob(options);
  if (!blob) return 'failed';

  const file = new File([blob], 'bingo-royale-victory.png', { type: 'image/png' });
  const sharePayload = {
    title: 'Bingo Royale Victory!',
    text: `🏆 ${options.playerName} won in Bingo Royale (Lv.${options.levelInfo.level} ${options.levelInfo.tier})!`,
    files: [file],
  };

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share(sharePayload);
      return 'shared';
    } catch (err) {
      // User cancelled share sheet -> treat gracefully without error
      if (err instanceof Error && err.name === 'AbortError') {
        return 'shared';
      }
    }
  }

  // Fallback: trigger PNG download cleanly
  try {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bingo-royale-${options.playerName.replace(/\s+/g, '-').toLowerCase()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}
