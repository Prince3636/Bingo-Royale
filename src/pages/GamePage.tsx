import React, { useState, useRef, useEffect } from 'react';
import { useGame } from '../contexts/GameContext';
import { useTheme } from '../contexts/ThemeContext';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Trophy, MessageSquare, LogOut, Sparkles, X, History, Clock, Volume2, VolumeX, Sun, Moon, Share2, Gamepad2, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { sound } from '../utils/sound';
import { triggerConfetti } from '../utils/confetti';
import { countMarkedCells } from '../utils/bingo';
import { statsManager, PlayerStats, getLevelInfo } from '../utils/stats';
import { achievementManager } from '../utils/achievements';
import { useLanguage } from '../contexts/LanguageContext';
import { shareOrDownloadVictoryCard } from '../utils/victoryCard';

interface TurnTimerBadgeProps {
  turnDeadline?: number;
  status: string;
  isMyTurn: boolean;
  playerName?: string;
  maxSeconds?: number;
}

const TurnTimerBadge = React.memo(function TurnTimerBadge({
  turnDeadline,
  status,
  isMyTurn,
  playerName,
  maxSeconds = 15
}: TurnTimerBadgeProps) {
  const [timeLeft, setTimeLeft] = useState<number>(maxSeconds);
  const lastTickSecondRef = useRef<number>(-1);

  useEffect(() => {
    lastTickSecondRef.current = -1;
    if (!turnDeadline || status !== 'playing') return;

    const updateTimer = () => {
      const remainingMs = turnDeadline - Date.now();
      const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
      setTimeLeft(seconds);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 200);
    return () => clearInterval(interval);
  }, [turnDeadline, status]);

  const lowThreshold = maxSeconds <= 5 ? 2 : 5;
  const isLowTime = timeLeft <= lowThreshold;

  useEffect(() => {
    if (isMyTurn && isLowTime && timeLeft > 0 && lastTickSecondRef.current !== timeLeft) {
      lastTickSecondRef.current = timeLeft;
      sound.playTick(timeLeft <= 3);
    }
  }, [isMyTurn, isLowTime, timeLeft]);

  return (
    <div 
      id="turn-timer"
      className={`flex items-center gap-1 px-2 py-1.5 rounded-xl border-2 font-mono font-black text-xs transition-colors ${
        isLowTime 
          ? 'border-arcade-crimson bg-arcade-crimson/15 text-arcade-crimson animate-pulse' 
          : 'border-card-border bg-panel text-fg-base'
      }`}
      title={isMyTurn ? "Your turn timer" : `${playerName || 'Current player'}'s turn timer`}
    >
      <Clock size={13} className={isLowTime ? 'text-arcade-crimson animate-spin' : 'opacity-60'} />
      <span>{timeLeft}s</span>
    </div>
  );
});

const TurnTimerProgress = React.memo(function TurnTimerProgress({
  turnDeadline,
  status,
  maxSeconds = 15,
}: {
  turnDeadline?: number;
  status: string;
  maxSeconds?: number;
}) {
  const [pct, setPct] = useState<number>(100);

  useEffect(() => {
    if (!turnDeadline || status !== 'playing') {
      setPct(100);
      return;
    }
    const totalMs = Math.max(1000, maxSeconds * 1000);
    const update = () => {
      const remainingMs = Math.max(0, turnDeadline - Date.now());
      setPct(Math.min(100, (remainingMs / totalMs) * 100));
    };
    update();
    const timer = setInterval(update, 100);
    return () => clearInterval(timer);
  }, [turnDeadline, status, maxSeconds]);

  const isLow = pct <= (maxSeconds <= 5 ? 40 : 33);

  return (
    <div className="w-full h-1.5 rounded-full bg-card-border/60 overflow-hidden">
      <div
        className={`h-full rounded-full transition-[width] duration-100 ease-linear ${
          isLow ? 'bg-arcade-crimson' : 'bg-arcade-amber'
        }`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
});

interface BingoCellProps {
  rIdx: number;
  cIdx: number;
  num: number;
  isMarked: boolean;
  isDrawn: boolean;
  isMyTurn: boolean;
  isLastDrawn: boolean;
  isFocused: boolean;
  theme?: string;
  onCellClick: (r: number, c: number, num: number, canMark: boolean) => void;
  onFocusCell: (r: number, c: number) => void;
}

const THEME_ACCENTS: Record<string, { border: string; ring: string; bg: string }> = {
  amber: { border: 'border-arcade-amber', ring: 'ring-arcade-amber', bg: 'bg-arcade-amber/25' },
  cyberpunk: { border: 'border-purple-500', ring: 'ring-pink-500', bg: 'bg-purple-500/25' },
  emerald: { border: 'border-emerald-500', ring: 'ring-emerald-400', bg: 'bg-emerald-500/25' },
  ocean: { border: 'border-cyan-500', ring: 'ring-cyan-400', bg: 'bg-cyan-500/25' }
};

const BingoCell = React.memo(function BingoCell({
  rIdx,
  cIdx,
  num,
  isMarked,
  isDrawn,
  isMyTurn,
  isLastDrawn,
  isFocused,
  theme = 'amber',
  onCellClick,
  onFocusCell,
}: BingoCellProps) {
  const canMark = !isMarked && (isDrawn || isMyTurn);
  const accent = THEME_ACCENTS[theme] || THEME_ACCENTS.amber;

  return (
    <button
      role="gridcell"
      aria-selected={isMarked}
      aria-label={`Number ${num}${isMarked ? ', Marked' : isDrawn ? ', Called and ready to mark' : isMyTurn ? ', Your turn to call' : ', Unmarked'}`}
      onClick={() => {
        onFocusCell(rIdx, cIdx);
        onCellClick(rIdx, cIdx, num, canMark);
      }}
      disabled={!canMark}
      className={`
        aspect-square rounded-xl border-2 flex items-center justify-center font-black text-sm sm:text-lg transition-all relative overflow-hidden select-none
        ${isMarked 
          ? 'bg-red-500/10 border-red-500/40 text-fg-base cursor-default shadow-inner' 
          : !isMarked && isDrawn
          ? `${accent.bg} ${accent.border} text-fg-base ring-2 ${accent.ring} ring-offset-1 font-black animate-pulse cursor-pointer hover:scale-105 active:scale-95` 
          : !isMarked && isMyTurn
          ? `bg-panel border-fg-base text-fg-base hover:${accent.border} cursor-pointer hover:scale-105 active:scale-95 arcade-shadow-sm` 
          : 'bg-panel border-card-border text-fg-base/70 cursor-not-allowed opacity-80'
        }
        ${isLastDrawn && !isMarked ? `glow-amber scale-105 ring-2 ${accent.ring}` : ''}
        ${isFocused ? `outline-none ring-3 ${accent.ring} ring-offset-2 z-10` : ''}
      `}
    >
      <span className={`z-0 ${isMarked ? 'opacity-45 font-bold' : ''}`}>{num}</span>

      {isMarked && (
        <motion.div 
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.15 }}
          className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
        >
          <div className="relative w-[70%] h-[70%] flex items-center justify-center">
            <div className="w-full h-[2.5px] sm:h-[3px] bg-arcade-crimson/85 rotate-45 rounded-full absolute" />
            <div className="w-full h-[2.5px] sm:h-[3px] bg-arcade-crimson/85 -rotate-45 rounded-full absolute" />
          </div>
        </motion.div>
      )}

      {!isMarked && isDrawn && (
        <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-arcade-amber animate-ping z-10" />
      )}
    </button>
  );
});

export const GamePage: React.FC = () => {
  const { gameState, messages, sendMessage, markNumber, socket, playerId, leaveRoom, resetRoom, showNotification, latencyMs, boardTheme } = useGame();
  const { isDark, toggleTheme } = useTheme();
  const { t } = useLanguage();
  const [isMuted, setIsMuted] = useState(() => sound.getMuted());
  const [chatText, setChatText] = useState('');
  const [mobileTab, setMobileTab] = useState<'game' | 'players' | 'chat'>('game');
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [lastReadMessageCount, setLastReadMessageCount] = useState(0);
  const [focusedCell, setFocusedCell] = useState<{ r: number; c: number }>({ r: 2, c: 2 });
  const chatEndRef = useRef<HTMLDivElement>(null);
  const prevTurnRef = useRef<string | null>(null);
  const prevDrawnCountRef = useRef<number>(0);
  const hasRecordedMatchRef = useRef<boolean>(false);
  const [playerStats, setPlayerStats] = useState<PlayerStats>(() => statsManager.get());
  const [lastXpEarned, setLastXpEarned] = useState<number>(0);
  const [isSharingCard, setIsSharingCard] = useState<boolean>(false);
  const [historyTab, setHistoryTab] = useState<'pool' | 'sequence'>('pool');
  const [floatingReactions, setFloatingReactions] = useState<Array<{ id: string; emoji: string; xPercent: number; speed: number }>>([]);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(15);

  const myPlayer = gameState?.players.find(p => p.id === playerId || (socket?.id && p.socketId === socket.id));
  const isMyTurn = !!(myPlayer && gameState?.currentTurn === myPlayer.id);
  const currentPlayer = gameState?.players.find(p => p.id === gameState?.currentTurn);

  // Track remaining seconds for danger screen border glow
  useEffect(() => {
    if (!gameState?.turnDeadline || gameState.status !== 'playing') {
      setSecondsRemaining(15);
      return;
    }
    const update = () => {
      const remainingMs = gameState.turnDeadline! - Date.now();
      setSecondsRemaining(Math.max(0, Math.ceil(remainingMs / 1000)));
    };
    update();
    const interval = setInterval(update, 250);
    return () => clearInterval(interval);
  }, [gameState?.turnDeadline, gameState?.status]);

  const maxTurnSeconds = gameState?.turnTimeLimitSeconds || 15;
  const isDangerTime = isMyTurn && secondsRemaining <= (maxTurnSeconds <= 5 ? 2 : 4) && secondsRemaining > 0;

  // Floating reactions trigger (Live Stream effect)
  const triggerFloatingReaction = (rawText: string) => {
    const match = rawText.match(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/u);
    const emoji = match ? match[0] : '🔥';
    const now = Date.now();
    const newItems = Array.from({ length: 4 }).map((_, i) => ({
      id: `${now}-${i}-${Math.random()}`,
      emoji,
      xPercent: 65 + (Math.random() * 25 - 10),
      speed: 1.6 + Math.random() * 0.7
    }));

    setFloatingReactions(prev => [...prev.slice(-12), ...newItems]);
    sound.playPop();

    setTimeout(() => {
      setFloatingReactions(prev => prev.filter(item => !newItems.some(n => n.id === item.id)));
    }, 2400);
  };

  // Trigger floating reaction when receiving incoming chat messages containing emojis
  const prevMsgCountRef = useRef<number>(messages.length);
  useEffect(() => {
    if (messages.length > prevMsgCountRef.current) {
      const lastMsg = messages[messages.length - 1];
      if (lastMsg && /[\p{Emoji_Presentation}\p{Extended_Pictographic}]/u.test(lastMsg.text)) {
        triggerFloatingReaction(lastMsg.text);
      }
    }
    prevMsgCountRef.current = messages.length;
  }, [messages]);

  // Keyboard navigation for Bingo grid (Arrow Keys + Space/Enter)
  useEffect(() => {
    if (gameState?.status !== 'playing') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
        return;
      }

      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          setFocusedCell(prev => ({ ...prev, r: Math.max(0, prev.r - 1) }));
          break;
        case 'ArrowDown':
          e.preventDefault();
          setFocusedCell(prev => ({ ...prev, r: Math.min(4, prev.r + 1) }));
          break;
        case 'ArrowLeft':
          e.preventDefault();
          setFocusedCell(prev => ({ ...prev, c: Math.max(0, prev.c - 1) }));
          break;
        case 'ArrowRight':
          e.preventDefault();
          setFocusedCell(prev => ({ ...prev, c: Math.min(4, prev.c + 1) }));
          break;
        case 'Enter':
        case ' ':
          e.preventDefault();
          if (myPlayer?.board) {
            const num = myPlayer.board[focusedCell.r][focusedCell.c];
            const isMarked = myPlayer.marked[focusedCell.r][focusedCell.c];
            const isDrawn = gameState.drawnNumbers.includes(num);
            const canMark = !isMarked && (isDrawn || isMyTurn);
            if (canMark) {
              handleCellClick(focusedCell.r, focusedCell.c, num, canMark);
            }
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [focusedCell, gameState?.status, gameState?.drawnNumbers, isMyTurn, myPlayer]);

  // Sound triggers on turn changes and number draws
  useEffect(() => {
    if (gameState?.status === 'playing') {
      if (isMyTurn && prevTurnRef.current !== myPlayer?.id) {
        sound.playYourTurn();
      }
      prevTurnRef.current = gameState.currentTurn;

      if (gameState.drawnNumbers.length > prevDrawnCountRef.current) {
        sound.playDraw();
      }
      prevDrawnCountRef.current = gameState.drawnNumbers.length;
    }
  }, [gameState?.currentTurn, gameState?.drawnNumbers.length, isMyTurn, myPlayer?.id, gameState?.status]);

  useEffect(() => {
    if (gameState?.winner) {
      sound.playVictory();
      triggerConfetti(gameState.status === 'finished' ? 5000 : 3000);
      if (gameState.winner.id === myPlayer?.id) {
        achievementManager.unlock('first_win');
      }
      if (gameState.status === 'finished' && gameState.overallWinner) {
        showNotification('🏆 CHAMPION!', `${gameState.overallWinner.name} won the championship with ${gameState.overallWinner.score} wins!`, 12000);
      } else {
        showNotification('🎉 BINGO!', `${gameState.winner.name} won this round!`, 8000);
      }
    }
  }, [gameState?.status, gameState?.winner?.id, myPlayer?.id]);

  // Track career stats & achievements automatically when a match finishes
  useEffect(() => {
    if (gameState?.status === 'finished' && gameState.overallWinner && !hasRecordedMatchRef.current) {
      hasRecordedMatchRef.current = true;
      const isWinner = gameState.overallWinner.id === myPlayer?.id;
      const updated = statsManager.recordMatch(isWinner, myPlayer?.completedLines || 0);
      setPlayerStats(updated);
      setLastXpEarned(updated.xpEarned);

      if (isWinner) {
        if (updated.currentStreak >= 3) {
          achievementManager.unlock('win_streak_3');
        }
        const botCount = gameState.players.filter(p => p.isBot).length;
        if (botCount >= 2) {
          achievementManager.unlock('bot_slayer');
        }
        if (gameState.targetRounds > 1) {
          achievementManager.unlock('champion');
        }
      }
    } else if (gameState?.status === 'playing') {
      hasRecordedMatchRef.current = false;
    }
  }, [gameState?.status, gameState?.overallWinner?.id, myPlayer?.id, myPlayer?.completedLines, gameState?.players, gameState?.targetRounds]);

  useEffect(() => {
    if (mobileTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setLastReadMessageCount(messages.length);
    }
  }, [messages, mobileTab]);

  // Reset mobile tab back to game when a match ends so Winner screen is always visible
  useEffect(() => {
    if (gameState?.status === 'finished') {
      setMobileTab('game');
    }
  }, [gameState?.status]);

  const unreadCount = Math.max(0, messages.length - lastReadMessageCount);

  if (!gameState) return null;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    sendMessage(chatText.trim());
    setChatText('');
  };

  const handleCellClick = (r: number, c: number, num: number, canMark: boolean) => {
    if (!canMark) return;
    sound.playPop();

    // Check Speed Demon achievement (< 2s on turn)
    if (isMyTurn && gameState.turnStartedAt) {
      const elapsed = Date.now() - gameState.turnStartedAt;
      if (elapsed < 2000) {
        achievementManager.unlock('speed_demon');
      }
    }

    // Check Double Diagonal achievement
    if (myPlayer?.marked) {
      const d1 = [0,1,2,3,4].every(i => myPlayer.marked[i][i] || (r === i && c === i));
      const d2 = [0,1,2,3,4].every(i => myPlayer.marked[i][4 - i] || (r === i && c === 4 - i));
      if (d1 && d2) {
        achievementManager.unlock('double_diagonal');
      }
    }

    markNumber(r, c);
  };

  const confirmExit = () => {
    sound.playPop();
    toast.custom((toastItem) => (
      <div className={`${toastItem.visible ? 'animate-enter' : 'animate-leave'} max-w-sm w-full bg-panel border-3 border-fg-base arcade-shadow-lg p-5 rounded-2xl`}>
        <h3 className="text-base font-black uppercase italic tracking-wider text-fg-base mb-1.5 border-b-2 border-card-border pb-2">
          {t('quitConfirmTitle')}
        </h3>
        <p className="text-xs font-mono text-fg-base opacity-75 mb-4">
          {t('quitConfirmDesc')}
        </p>
        <div className="flex gap-2">
          <button 
            onClick={() => toast.dismiss(toastItem.id)} 
            className="flex-1 py-2.5 px-3 rounded-lg border-2 border-fg-base font-bold uppercase text-xs hover:bg-black/5 dark:hover:bg-white/5"
          >
            {t('stayBtn')}
          </button>
          <button 
            onClick={() => { toast.dismiss(toastItem.id); leaveRoom(); }} 
            className="flex-1 py-2.5 px-3 rounded-lg bg-arcade-crimson text-white border-2 border-fg-base font-bold uppercase text-xs hover:opacity-90"
          >
            {t('quitBtn')}
          </button>
        </div>
      </div>
    ), { duration: 15000 });
  };

  const lastDrawnNumber = gameState.drawnNumbers.length > 0 
    ? gameState.drawnNumbers[gameState.drawnNumbers.length - 1] 
    : null;

  const recentDrawnNumbers = [...gameState.drawnNumbers].reverse().slice(0, 8);

  return (
    <div className="h-[100dvh] max-h-[100dvh] bg-bg-base text-fg-base flex flex-col font-sans overflow-hidden select-none relative">
      {/* Screen Edge Danger Vignette for Last 4 Seconds of Turn */}
      {isDangerTime && (
        <div className="pointer-events-none fixed inset-0 border-4 sm:border-8 border-red-500/50 shadow-[inset_0_0_30px_rgba(239,68,68,0.35)] animate-pulse z-50 transition-opacity" />
      )}

      {/* Floating Reactions Container (Live Stream Effect) */}
      <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
        <AnimatePresence>
          {floatingReactions.map(r => (
            <motion.div
              key={r.id}
              initial={{ opacity: 1, scale: 0.6, y: '90vh', x: `${r.xPercent}vw` }}
              animate={{ 
                opacity: [1, 1, 0], 
                scale: [0.8, 1.4, 1.2], 
                y: '40vh',
                x: `${r.xPercent + (Math.random() * 8 - 4)}vw`
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: r.speed, ease: 'easeOut' }}
              className="absolute text-2xl sm:text-3xl select-none filter drop-shadow-md"
            >
              {r.emoji}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      {/* 1. Sleek Compact Header (Safe-Area Aware) */}
      <header className="shrink-0 bg-panel/95 backdrop-blur-md border-b-2 border-fg-base px-3 sm:px-6 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] py-2 pt-[max(0.5rem,env(safe-area-inset-top))] flex items-center justify-between z-30">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-arcade-amber border-2 border-fg-base flex items-center justify-center font-black text-black text-xs sm:text-sm">
            B
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-black italic uppercase tracking-tight leading-none">
              {t('appName')}
            </h1>
            <div className="flex items-center gap-1.5 text-[10px] font-mono opacity-60">
              <span>RM: {gameState.roomId}</span>
              <span>•</span>
              <span className="font-bold text-arcade-amber">
                {t('roundLabel')} {gameState.currentRound}/{gameState.targetRounds}
              </span>
              {latencyMs !== null && (
                <>
                  <span>•</span>
                  <span className={`font-bold ${latencyMs < 100 ? 'text-emerald-500' : latencyMs < 250 ? 'text-amber-500' : 'text-red-500'}`}>
                    {latencyMs}ms
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Center / Right controls (Unified Header, Zero Overlap) */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            onClick={() => { sound.playPop(); setIsHistoryOpen(!isHistoryOpen); }}
            className={`px-2 py-1 rounded-lg border-2 border-fg-base text-[11px] font-mono font-bold uppercase flex items-center gap-1 transition-all ${
              isHistoryOpen ? 'bg-fg-base text-bg-base' : 'bg-panel hover:bg-black/5 dark:hover:bg-white/5'
            }`}
            title="Drawn Numbers History"
          >
            <History size={13} />
            <span className="hidden xs:inline">{t('drawnBtn')}</span>
            <span>{gameState.drawnNumbers.length}</span>
          </button>

          <button
            onClick={() => {
              const next = sound.toggleMute();
              setIsMuted(next);
            }}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-panel border-2 border-fg-base flex items-center justify-center hover:scale-105 active:scale-95 transition-all text-fg-base"
            title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
            aria-label="Toggle Sound"
          >
            {isMuted ? <VolumeX size={14} className="opacity-60" /> : <Volume2 size={14} className="text-arcade-amber" />}
          </button>

          <button
            onClick={toggleTheme}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-panel border-2 border-fg-base flex items-center justify-center hover:scale-105 active:scale-95 transition-all text-fg-base"
            title="Toggle Theme"
            aria-label="Toggle Theme"
          >
            {isDark ? <Sun size={14} className="text-arcade-amber" /> : <Moon size={14} />}
          </button>

          <button
            onClick={confirmExit}
            className="px-2 sm:px-2.5 py-1 rounded-lg border-2 border-fg-base text-arcade-crimson hover:bg-red-500/10 text-[11px] font-bold uppercase flex items-center gap-1 transition-colors"
            title="Quit Match"
          >
            <LogOut size={13} />
            <span className="hidden xs:inline">{t('quitBtn')}</span>
          </button>
        </div>
      </header>

      {/* 2. Main Game Viewport (Desktop 60/40 Bento Grid / Mobile Tabbed Bento) */}
      <main className="flex-1 min-h-0 w-full max-w-6xl mx-auto p-2 sm:p-3 lg:p-4 grid grid-cols-1 lg:grid-cols-12 gap-2.5 lg:gap-4 overflow-hidden">
        {/* Left Bento Arena (~60% Desktop / Mobile 'game' Tab or Winner Screen) */}
        <section
          className={`lg:col-span-7 flex-col min-h-0 overflow-hidden ${
            gameState.status === 'finished' || mobileTab === 'game' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {/* Winner / Champion Screen Overlay */}
          {gameState.status === 'finished' && gameState.overallWinner ? (
            <div className="flex-1 min-h-0 overflow-y-auto flex items-center justify-center p-1">
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-full max-w-md bg-panel border-3 border-fg-base rounded-2xl p-6 sm:p-8 text-center arcade-shadow-lg"
              >
                <div className="w-16 h-16 sm:w-20 sm:h-20 bg-arcade-amber border-3 border-fg-base rounded-2xl mx-auto flex items-center justify-center mb-4 text-black arcade-shadow">
                  <Trophy size={36} />
                </div>
                <div className="inline-block px-3 py-1 rounded-full bg-arcade-amber/20 text-arcade-amber font-mono text-xs font-bold uppercase mb-2">
                  {t('matchComplete')}
                </div>
                <h2 className="text-2xl sm:text-4xl font-black uppercase italic tracking-tight mb-1 flex items-center justify-center gap-2">
                  <span>{gameState.overallWinner.avatar || '👑'}</span>
                  <span>{gameState.overallWinner.name} {t('winsSuffix')}</span>
                </h2>
                <p className="text-xs font-mono opacity-70 mb-4">
                  Championship Winner with {gameState.overallWinner.score} Total Wins
                </p>

                {/* Career Stats, XP & Level Card */}
                {(() => {
                  const levelInfo = getLevelInfo(playerStats.xp);
                  return (
                    <div className="mb-5 p-3 rounded-xl bg-panel-subtle border border-card-border font-mono text-center space-y-2">
                      <div className="flex items-center justify-between text-[11px] pb-1.5 border-b border-card-border/60">
                        <span className="font-black uppercase text-fg-base">
                          {levelInfo.badge} Lv.{levelInfo.level} {levelInfo.tier}
                        </span>
                        {lastXpEarned > 0 && (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-500 font-black">
                            +{lastXpEarned} XP
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <div className="text-[9px] opacity-60 uppercase font-bold">Wins</div>
                          <div className="font-black text-sm text-arcade-amber">{playerStats.matchesWon}/{playerStats.matchesPlayed}</div>
                        </div>
                        <div>
                          <div className="text-[9px] opacity-60 uppercase font-bold">Daily</div>
                          <div className="font-black text-sm text-sky-500">{playerStats.dailyStreak}d 📅</div>
                        </div>
                        <div>
                          <div className="text-[9px] opacity-60 uppercase font-bold">Lines</div>
                          <div className="font-black text-sm text-fg-base">{playerStats.linesCompleted} 🎯</div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <div className="flex flex-col gap-2.5">
                  {gameState.overallWinner.id === myPlayer?.id && (
                    <button
                      type="button"
                      disabled={isSharingCard}
                      onClick={async () => {
                        sound.playPop();
                        setIsSharingCard(true);
                        const variantLabel =
                          gameState.gameVariant === 'blitz'
                            ? 'Speed Blitz 5s'
                            : gameState.gameVariant === 'blackout'
                            ? 'Blackout 25'
                            : 'Classic 5x5';
                        const res = await shareOrDownloadVictoryCard({
                          playerName: myPlayer.name,
                          avatar: myPlayer.avatar || '👑',
                          levelInfo: getLevelInfo(playerStats.xp),
                          wins: playerStats.matchesWon,
                          dailyStreak: playerStats.dailyStreak,
                          variantLabel,
                        });
                        setIsSharingCard(false);
                        if (res === 'downloaded') {
                          toast.success('Victory Card saved as PNG!', { id: 'victory-card' });
                        } else if (res === 'failed') {
                          toast.error('Could not generate Victory Card.');
                        }
                      }}
                      className="w-full py-3 bg-emerald-600 text-white font-black uppercase tracking-wider rounded-xl border-2 border-fg-base arcade-shadow hover:bg-emerald-500 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Share2 size={17} />
                      <span>{isSharingCard ? 'Creating Card...' : 'Share Victory Card 📸'}</span>
                    </button>
                  )}

                  {myPlayer?.isHost ? (
                    <button
                      onClick={() => {
                        sound.playPop();
                        resetRoom();
                      }}
                      className="w-full py-3.5 bg-arcade-amber text-black font-black uppercase tracking-wider rounded-xl arcade-shadow hover:scale-[1.01] active:translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Sparkles size={18} />
                      <span>{t('playAgainBtn')}</span>
                    </button>
                  ) : (
                    <div className="py-2.5 px-3 rounded-xl bg-black/5 dark:bg-white/5 border border-card-border font-mono text-xs opacity-75">
                      {t('waitingHostReset')}
                    </div>
                  )}
                  <button
                    onClick={leaveRoom}
                    className="w-full py-3 bg-panel border-2 border-fg-base text-fg-base font-bold uppercase tracking-wider rounded-xl hover:bg-black/5 dark:hover:bg-white/5 transition-all cursor-pointer"
                  >
                    {t('leaveRoomEndBtn')}
                  </button>
                </div>
              </motion.div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 bg-panel border-2 border-fg-base rounded-2xl p-2.5 sm:p-3.5 lg:p-4 arcade-shadow-lg flex flex-col justify-between gap-2 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {/* Top Arena HUD + Dynamic Progress Bar */}
              <div className="shrink-0 pb-2 border-b-2 border-card-border/70 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <motion.div
                      key={lastDrawnNumber ?? 'none'}
                      initial={{ scale: 0.5, rotate: -30, opacity: 0 }}
                      animate={{ scale: 1, rotate: 0, opacity: 1 }}
                      transition={{ type: 'spring', damping: 12, stiffness: 220 }}
                      className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-gradient-to-br from-amber-300 via-arcade-amber to-amber-600 border-2 border-fg-base flex flex-col items-center justify-center text-black font-black arcade-shadow-sm shrink-0"
                    >
                      <span className="text-[7px] font-mono uppercase tracking-widest opacity-80 font-black">BALL</span>
                      <span className="text-base sm:text-xl font-mono leading-none tracking-tight">
                        {lastDrawnNumber !== null ? lastDrawnNumber : '--'}
                      </span>
                    </motion.div>

                    <div className="min-w-0">
                      <div className="text-[9px] font-mono uppercase opacity-60 font-bold leading-none mb-0.5">
                        {t('currentTurnLabel')}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm select-none shrink-0">
                          {currentPlayer?.avatar || (currentPlayer?.isBot ? '🤖' : '👤')}
                        </span>
                        <span className="font-black uppercase text-xs sm:text-sm truncate max-w-[110px] sm:max-w-[160px]">
                          {currentPlayer?.name}
                        </span>
                        {isMyTurn && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-arcade-amber text-black uppercase animate-pulse shrink-0">
                            {t('youBadge')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <TurnTimerBadge
                      turnDeadline={gameState.turnDeadline}
                      status={gameState.status}
                      isMyTurn={isMyTurn}
                      playerName={currentPlayer?.name}
                      maxSeconds={gameState.turnTimeLimitSeconds || 15}
                    />
                    {isMyTurn ? (
                      <motion.div
                        animate={{ scale: [1, 1.04, 1] }}
                        transition={{ repeat: Infinity, duration: 1.2 }}
                        className="px-2 sm:px-2.5 py-1.5 rounded-xl bg-arcade-amber text-black font-black uppercase text-[10px] tracking-wider flex items-center gap-1 shadow-sm whitespace-nowrap"
                      >
                        <Sparkles size={12} />
                        <span>Pick!</span>
                      </motion.div>
                    ) : (
                      <div className="hidden sm:block px-2.5 py-1.5 rounded-xl bg-panel-subtle border border-card-border text-[10px] font-mono opacity-65 whitespace-nowrap">
                        Waiting...
                      </div>
                    )}
                  </div>
                </div>

                {/* Live Turn Progress Bar or Round Intermission Banner */}
                {gameState.winner && gameState.status === 'playing' ? (
                  <div className="px-3 py-1.5 rounded-xl bg-arcade-amber/20 border border-arcade-amber text-arcade-amber font-mono text-[11px] font-black text-center animate-pulse">
                    🏆 {gameState.winner.name} won Round {gameState.currentRound}/{gameState.targetRounds}! Next round starting in 5s...
                  </div>
                ) : (
                  <TurnTimerProgress
                    turnDeadline={gameState.turnDeadline}
                    status={gameState.status}
                    maxSeconds={gameState.turnTimeLimitSeconds || 15}
                  />
                )}
              </div>

              {/* Mobile Player Progress Ribbon (Visible on standard+ portrait phones, hidden on ultra-short/landscape screens to protect board room) */}
              <div className="hidden [@media(min-height:660px)]:flex lg:hidden items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden shrink-0">
                {gameState.players.map(p => {
                  const isCurrentTurn = gameState.currentTurn === p.id;
                  const isMe = p.id === myPlayer?.id;

                  return (
                    <div
                      key={p.id}
                      className={`flex items-center gap-1.5 px-2 py-1 rounded-xl border-2 shrink-0 transition-all ${
                        isCurrentTurn
                          ? 'border-arcade-amber bg-arcade-amber/20 font-bold shadow-sm'
                          : 'border-card-border bg-panel-subtle opacity-85'
                      }`}
                    >
                      <span className={`w-5 h-5 rounded-md text-[10px] font-mono font-bold flex items-center justify-center border ${
                        p.isBot ? 'bg-panel border-card-border text-fg-base' : 'bg-arcade-amber border-black text-black'
                      }`}>
                        {p.isHost ? '👑' : p.isBot ? '🤖' : p.name[0].toUpperCase()}
                      </span>
                      <span className={`text-[11px] font-bold uppercase truncate max-w-[70px] ${isMe ? 'text-arcade-amber' : ''}`}>
                        {isMe ? 'YOU' : p.name}
                      </span>
                      <span className="text-[10px] font-mono font-black text-arcade-crimson">
                        ⭐{p.completedLines}/5
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Dynamic Centered 5x5 BINGO Board */}
              <div className="flex-1 min-h-0 flex items-center justify-center py-0.5 shrink-0 lg:shrink">
                <div className="w-full max-w-[min(340px,43dvh)] sm:max-w-[min(380px,46dvh)] lg:max-w-[min(430px,52dvh)] mx-auto">
                  {/* B-I-N-G-O Header Marquee */}
                  <div className="grid grid-cols-5 gap-1.5 sm:gap-2 mb-1.5 sm:mb-2">
                    {['B', 'I', 'N', 'G', 'O'].map((letter, idx) => {
                      const isCompleted = (myPlayer?.completedLines || 0) > idx;
                      return (
                        <div
                          key={letter}
                          className={`aspect-[1.75/1] rounded-xl border-2 flex items-center justify-center text-base sm:text-xl font-black italic tracking-wider transition-all duration-300 ${
                            isCompleted
                              ? 'bg-gradient-to-br from-amber-400 via-arcade-amber to-arcade-crimson text-black border-amber-300 shadow-md scale-105 glow-amber animate-pulse'
                              : 'bg-panel-subtle text-fg-base/45 border-card-border'
                          }`}
                        >
                          {letter}
                        </div>
                      );
                    })}
                  </div>

                  {/* 5x5 Cells Grid */}
                  <div
                    role="grid"
                    aria-label="Bingo Game Board"
                    className="grid grid-cols-5 gap-1.5 sm:gap-2"
                  >
                    {myPlayer?.board.map((row, rIdx) =>
                      row.map((num, cIdx) => (
                        <BingoCell
                          key={`${rIdx}-${cIdx}`}
                          rIdx={rIdx}
                          cIdx={cIdx}
                          num={num}
                          isMarked={myPlayer.marked[rIdx][cIdx]}
                          isDrawn={gameState.drawnNumbers.includes(num)}
                          isMyTurn={isMyTurn}
                          isLastDrawn={lastDrawnNumber === num}
                          isFocused={focusedCell.r === rIdx && focusedCell.c === cIdx}
                          theme={boardTheme}
                          onCellClick={handleCellClick}
                          onFocusCell={(r, c) => setFocusedCell({ r, c })}
                        />
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom Bento Footer: Recent Calls + Mode/Lines Progress */}
              <div className="shrink-0 pt-2 border-t-2 border-card-border/70 flex items-center justify-between gap-2 text-[11px] font-mono">
                <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden min-w-0">
                  <span className="opacity-60 font-bold shrink-0">{t('recentLabel')}</span>
                  {recentDrawnNumbers.length > 0 ? (
                    recentDrawnNumbers.map((num, i) => (
                      <span
                        key={i}
                        className={`px-2 py-0.5 rounded-md font-black shrink-0 ${
                          i === 0 ? 'bg-arcade-amber text-black' : 'bg-panel-subtle border border-card-border text-fg-base'
                        }`}
                      >
                        {num}
                      </span>
                    ))
                  ) : (
                    <span className="opacity-45 italic">{t('noCallsYet')}</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {gameState.gameVariant === 'blitz' && (
                    <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-arcade-amber/15 text-arcade-amber font-black text-[10px]">
                      ⚡ 5s
                    </span>
                  )}
                  {gameState.gameVariant === 'blackout' ? (
                    <span className="px-2 py-0.5 rounded-md bg-panel-subtle border border-card-border font-black text-fg-base">
                      {myPlayer ? countMarkedCells(myPlayer.marked) : 0} / 25
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-md bg-panel-subtle border border-card-border font-black text-fg-base">
                      {(myPlayer?.completedLines || 0)} / 5 {t('linesProgress')} {(myPlayer?.completedLines || 0) >= 5 ? t('bingoDone') : ''}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right Bento Sidebar on Desktop (~40%) / Mobile 'players' & 'chat' Tabs */}
        <aside
          className={`lg:col-span-5 flex-col gap-2.5 lg:gap-4 min-h-0 overflow-hidden ${
            gameState.status !== 'finished' && (mobileTab === 'players' || mobileTab === 'chat')
              ? 'flex'
              : 'hidden lg:flex'
          }`}
        >
          {/* Mobile Turn Reminder Pill inside Players/Chat tabs so user never misses a turn */}
          <div className="lg:hidden shrink-0 flex items-center justify-between gap-2 px-3 py-2 rounded-xl border-2 border-fg-base bg-panel arcade-shadow-sm">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-mono uppercase opacity-60 shrink-0">Turn:</span>
              <span className={`text-xs font-black uppercase truncate ${isMyTurn ? 'text-arcade-amber' : ''}`}>
                {isMyTurn ? 'YOUR TURN!' : currentPlayer?.name}
              </span>
              <TurnTimerBadge
                turnDeadline={gameState.turnDeadline}
                status={gameState.status}
                isMyTurn={isMyTurn}
                playerName={currentPlayer?.name}
                maxSeconds={gameState.turnTimeLimitSeconds || 15}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                sound.playPop();
                setMobileTab('game');
              }}
              className={`px-2.5 py-1 rounded-lg font-black uppercase text-[10px] tracking-wider shrink-0 cursor-pointer ${
                isMyTurn
                  ? 'bg-arcade-amber text-black animate-pulse'
                  : 'bg-panel-subtle border border-card-border text-fg-base'
              }`}
            >
              {isMyTurn ? 'Pick Now →' : 'Board →'}
            </button>
          </div>

          {/* Top Right Bento Card: Compact Players */}
          <div
            className={`bg-panel border-2 border-fg-base rounded-2xl p-3.5 arcade-shadow flex-col min-h-0 ${
              mobileTab === 'players' ? 'flex flex-1' : 'hidden lg:flex shrink-0 lg:max-h-[42%]'
            }`}
          >
            <div className="flex items-center justify-between pb-2 mb-2.5 border-b-2 border-card-border shrink-0">
              <h2 className="font-black uppercase tracking-wider text-xs italic flex items-center gap-1.5">
                <Trophy size={14} className="text-arcade-amber" />
                <span>Players ({gameState.players.length}/5)</span>
              </h2>
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-panel-subtle border border-card-border font-bold">
                {gameState.gameVariant === 'blitz'
                  ? '⚡ Blitz 5s'
                  : gameState.gameVariant === 'blackout'
                  ? '⬛ Blackout'
                  : 'Classic'}
              </span>
            </div>

            <div className="space-y-2 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pr-0.5 min-h-0">
              {gameState.players.map(p => {
                const isCurrentTurn = gameState.currentTurn === p.id;
                const isMe = p.id === myPlayer?.id;

                return (
                  <div
                    key={p.id}
                    className={`px-3 py-2 rounded-xl border-2 transition-all flex items-center justify-between gap-2 ${
                      isCurrentTurn
                        ? 'border-arcade-amber bg-arcade-amber/15 shadow-sm'
                        : 'border-card-border bg-panel-subtle/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-7 h-7 rounded-lg border-2 border-fg-base flex items-center justify-center font-black text-xs shrink-0 ${
                        p.isBot ? 'bg-panel text-fg-base' : 'bg-arcade-amber text-black'
                      }`}>
                        {p.avatar || (p.isBot ? '🤖' : p.name[0].toUpperCase())}
                      </div>
                      <div className="min-w-0">
                        <span className={`text-xs font-bold uppercase truncate block leading-tight ${isMe ? 'text-arcade-amber' : ''}`}>
                          {p.name} {isMe && '(YOU)'}
                        </span>
                        <span className="text-[9px] font-mono opacity-55 block">
                          {p.isBot ? 'BOT' : p.connected ? 'ONLINE' : 'OFFLINE'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="flex gap-0.5">
                        {['B', 'I', 'N', 'G', 'O'].map((letter, i) => {
                          const isLit = p.completedLines > i;
                          return (
                            <span
                              key={letter}
                              className={`w-4 h-4 rounded text-[9px] font-mono font-black flex items-center justify-center border ${
                                isLit
                                  ? 'bg-arcade-crimson text-white border-red-700 animate-pulse'
                                  : 'bg-black/5 dark:bg-white/5 text-fg-base/40 border-card-border'
                              }`}
                            >
                              {letter}
                            </span>
                          );
                        })}
                      </div>
                      <span className="text-xs font-mono font-black text-arcade-amber whitespace-nowrap">
                        {p.score}W
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Right Bento Card: Match Chat */}
          <div
            className={`bg-panel border-2 border-fg-base rounded-2xl arcade-shadow flex-1 min-h-0 flex-col overflow-hidden ${
              mobileTab === 'chat' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            <div className="px-3.5 py-2.5 border-b-2 border-card-border flex items-center justify-between bg-fg-base text-bg-base shrink-0">
              <div className="flex items-center gap-2">
                <MessageSquare size={15} className="text-arcade-amber" />
                <h3 className="font-black uppercase text-xs tracking-wider italic">Match Chat</h3>
              </div>
              <span className="text-[10px] font-mono opacity-75">{messages.length} msgs</span>
            </div>

            {/* Chat Messages Log */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2 font-mono text-xs bg-bg-base/50">
              {messages.length === 0 ? (
                <div className="h-full flex items-center justify-center opacity-40 italic text-center p-4">
                  Send a message to your opponents!
                </div>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className="p-2 rounded-xl bg-panel border border-card-border">
                    <span className="font-black text-[10px] text-arcade-amber uppercase block leading-tight">
                      {m.sender}
                    </span>
                    <span className="text-fg-base break-words text-xs">{m.text}</span>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Quick Reactions Bar */}
            <div className="px-2.5 py-1.5 border-t border-card-border/60 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:flex-wrap bg-panel-subtle select-none shrink-0">
              {['🔥', '😂', '😱', 'GG! 🏆', 'Bingo soon! 🎯'].map((reaction) => (
                <button
                  key={reaction}
                  type="button"
                  onClick={() => {
                    triggerFloatingReaction(reaction);
                    sendMessage(reaction);
                  }}
                  className="px-2 py-0.5 rounded-lg border border-card-border bg-panel text-[11px] font-mono hover:border-arcade-amber active:scale-95 transition-all shrink-0 cursor-pointer"
                >
                  {reaction}
                </button>
              ))}
            </div>

            {/* Chat Input */}
            <form onSubmit={handleSend} className="p-2.5 border-t-2 border-card-border flex gap-2 bg-panel shrink-0">
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Say something..."
                maxLength={100}
                className="flex-1 px-3 py-2 rounded-lg border-2 border-card-border font-mono text-xs focus:outline-none focus:border-arcade-amber bg-panel text-fg-base"
              />
              <button
                type="submit"
                className="px-3 py-2 bg-fg-base text-bg-base rounded-lg hover:opacity-90 active:scale-95 transition-all cursor-pointer"
              >
                <Send size={14} />
              </button>
            </form>
          </div>
        </aside>
      </main>

      {/* Mobile Tabbed Bento Navigation Bar (< lg screens, Active Match Only, Zero Overlapping FAB) */}
      {gameState.status !== 'finished' && (
        <nav
          aria-label="Game Sections"
          className="lg:hidden shrink-0 bg-panel/95 backdrop-blur-md border-t-2 border-fg-base px-2 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] grid grid-cols-3 gap-1.5 z-30"
        >
          <button
            type="button"
            onClick={() => {
              sound.playPop();
              setMobileTab('game');
            }}
            className={`py-2 px-2 rounded-xl font-black uppercase text-[11px] font-mono flex items-center justify-center gap-1.5 transition-all relative cursor-pointer ${
              mobileTab === 'game'
                ? 'bg-arcade-amber text-black border-2 border-fg-base arcade-shadow-sm'
                : 'text-fg-base/70 hover:text-fg-base hover:bg-black/5 dark:hover:bg-white/5 border-2 border-transparent'
            }`}
          >
            <Gamepad2 size={15} />
            <span>Game</span>
            {isMyTurn && mobileTab !== 'game' && (
              <span className="w-2 h-2 rounded-full bg-arcade-crimson animate-ping" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              sound.playPop();
              setMobileTab('players');
            }}
            className={`py-2 px-2 rounded-xl font-black uppercase text-[11px] font-mono flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              mobileTab === 'players'
                ? 'bg-arcade-amber text-black border-2 border-fg-base arcade-shadow-sm'
                : 'text-fg-base/70 hover:text-fg-base hover:bg-black/5 dark:hover:bg-white/5 border-2 border-transparent'
            }`}
          >
            <Users size={15} />
            <span>Players ({gameState.players.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.playPop();
              setMobileTab('chat');
            }}
            className={`py-2 px-2 rounded-xl font-black uppercase text-[11px] font-mono flex items-center justify-center gap-1.5 transition-all relative cursor-pointer ${
              mobileTab === 'chat'
                ? 'bg-arcade-amber text-black border-2 border-fg-base arcade-shadow-sm'
                : 'text-fg-base/70 hover:text-fg-base hover:bg-black/5 dark:hover:bg-white/5 border-2 border-transparent'
            }`}
          >
            <MessageSquare size={15} />
            <span>Chat ({messages.length})</span>
            {unreadCount > 0 && mobileTab !== 'chat' && (
              <span className="px-1.5 py-0.2 min-w-[18px] text-center bg-arcade-crimson text-white rounded-full text-[9px] font-bold animate-bounce">
                {unreadCount}
              </span>
            )}
          </button>
        </nav>
      )}

      {/* History Slide-over Drawer */}
      <AnimatePresence>
        {isHistoryOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex justify-center items-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-panel border-3 border-fg-base rounded-2xl arcade-shadow-lg p-5 flex flex-col max-h-[80vh]"
            >
              <div className="flex items-center justify-between pb-3 mb-3 border-b-2 border-card-border">
                <div className="flex items-center gap-2">
                  <History size={18} className="text-arcade-amber" />
                  <h3 className="font-black uppercase text-sm italic tracking-wider">
                    Drawn Numbers History ({gameState.drawnNumbers.length}/25)
                  </h3>
                </div>
                <button 
                  onClick={() => setIsHistoryOpen(false)}
                  className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/5"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Tab Selector: Remaining Pool vs Call Sequence */}
              <div className="flex items-center gap-1.5 p-1 mb-3 rounded-xl bg-panel-subtle border border-card-border font-mono text-xs shrink-0 select-none">
                <button
                  type="button"
                  onClick={() => { sound.playPop(); setHistoryTab('pool'); }}
                  className={`flex-1 py-1.5 rounded-lg font-black uppercase text-center transition-all cursor-pointer ${
                    historyTab === 'pool'
                      ? 'bg-arcade-amber text-black arcade-shadow-sm'
                      : 'text-fg-base/70 hover:text-fg-base'
                  }`}
                >
                  {t('poolTab')} ({25 - gameState.drawnNumbers.length})
                </button>
                <button
                  type="button"
                  onClick={() => { sound.playPop(); setHistoryTab('sequence'); }}
                  className={`flex-1 py-1.5 rounded-lg font-black uppercase text-center transition-all cursor-pointer ${
                    historyTab === 'sequence'
                      ? 'bg-arcade-amber text-black arcade-shadow-sm'
                      : 'text-fg-base/70 hover:text-fg-base'
                  }`}
                >
                  {t('orderTab')} ({gameState.drawnNumbers.length})
                </button>
              </div>

              {/* Tab 1: Remaining Pool 1-25 Heatmap */}
              {historyTab === 'pool' && (
                <div className="flex-1 overflow-y-auto">
                  <div className="grid grid-cols-5 gap-1.5 sm:gap-2 p-1">
                    {Array.from({ length: 25 }, (_, i) => i + 1).map((num) => {
                      const isDrawn = gameState.drawnNumbers.includes(num);
                      return (
                        <div
                          key={num}
                          className={`aspect-square rounded-xl border-2 flex items-center justify-center font-mono font-black text-sm sm:text-base transition-all ${
                            isDrawn
                              ? 'bg-black/5 dark:bg-white/5 border-card-border/50 text-fg-base/30 line-through'
                              : 'bg-arcade-amber/15 border-arcade-amber text-arcade-amber shadow-sm animate-pulse'
                          }`}
                        >
                          {num}
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-3 p-2 rounded-xl bg-panel-subtle border border-card-border text-[11px] font-mono text-center opacity-80">
                    <span className="font-bold text-arcade-amber">{25 - gameState.drawnNumbers.length} numbers</span> remaining in pool • <span className="font-bold">{gameState.drawnNumbers.length} called</span>
                  </div>
                </div>
              )}

              {/* Tab 2: Call Sequence Order */}
              {historyTab === 'sequence' && (
                <div className="flex-1 overflow-y-auto">
                  {gameState.drawnNumbers.length === 0 ? (
                    <p className="text-center font-mono text-xs opacity-50 py-8">
                      No numbers have been drawn yet in this round.
                    </p>
                  ) : (
                    <div className="grid grid-cols-5 gap-2 p-1">
                      {gameState.drawnNumbers.map((num, idx) => (
                        <div 
                          key={idx}
                          className={`aspect-square rounded-xl border-2 flex flex-col items-center justify-center font-black ${
                            idx === gameState.drawnNumbers.length - 1 
                              ? 'border-arcade-amber bg-arcade-amber text-black shadow-sm' 
                              : 'border-card-border bg-panel text-fg-base'
                          }`}
                        >
                          <span className="text-[9px] font-mono opacity-50">#{idx + 1}</span>
                          <span className="text-base sm:text-lg">{num}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

