import React, { useState, useEffect, useRef } from 'react';
import { useGame } from '../contexts/GameContext';
import { useTheme } from '../contexts/ThemeContext';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, Play, LogOut, Copy, RefreshCw, Trash2, CheckCircle2, 
  Bot, Shield, BookOpen, Sparkles, Check, MessageSquare, 
  Send, X, Plus, Edit3, Volume2, VolumeX, Sun, Moon, ArrowRight, ArrowLeft, Share2, QrCode, MessageCircle
} from 'lucide-react';
import { generateBingoBoard } from '../utils/bingo';
import { MatchVariant } from '../types/game';
import toast from 'react-hot-toast';
import { sound } from '../utils/sound';
import { isNative } from '../utils/mobile';
import QRCode from 'qrcode';
import { useLanguage } from '../contexts/LanguageContext';

// Track room notifications globally to prevent duplicate messages across StrictMode mounts
const notifiedRoomSet = new Set<string>();

export const LobbyPage: React.FC = () => {
  const { t } = useLanguage();
  const { 
    gameState, gameMode, messages, sendMessage, startGame, addBot, kickPlayer, 
    leaveRoom, socket, playerId, playerName, setBoard, setPlayerReady, setRounds, setGameVariant, showNotification, latencyMs 
  } = useGame();

  const publicSiteUrl =
    (import.meta.env.VITE_SITE_URL as string | undefined)?.trim().replace(/\/+$/, '') ||
    (isNative ? 'https://bingo-royale-bay.vercel.app' : (typeof window !== 'undefined' ? window.location.origin : 'https://bingo-royale-bay.vercel.app'));

  const { isDark, toggleTheme } = useTheme();
  const [isMuted, setIsMuted] = useState(() => sound.getMuted());

  // 2-Step Lobby Wizard ('room' -> 'board')
  const [lobbyStep, setLobbyStep] = useState<'room' | 'board'>('room');

  const [localBoard, setLocalBoard] = useState<number[][]>(
    Array(5).fill(null).map(() => Array(5).fill(0))
  );
  const [copied, setCopied] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatText, setChatText] = useState('');
  const [lastReadMessageCount, setLastReadMessageCount] = useState(0);
  const [isAddBotModalOpen, setIsAddBotModalOpen] = useState(false);
  const [isReadying, setIsReadying] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isShuffling, setIsShuffling] = useState(false);
  const [selectedNumber, setSelectedNumber] = useState<number | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    if (gameState?.roomId && gameMode !== 'local') {
      const url = `${publicSiteUrl}/?room=${gameState.roomId}`;
      QRCode.toDataURL(url, {
        width: 256,
        margin: 1,
        color: {
          dark: '#000000',
          light: '#ffffff'
        }
      }).then(setQrDataUrl).catch(() => {});
    }
  }, [gameState?.roomId, gameMode, publicSiteUrl]);

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Reliable player & host resolution — match by ID or socket only
  const myPlayer = gameState?.players.find(p => 
    (playerId && p.id === playerId) || 
    (socket?.id && p.socketId === socket.id)
  );

  const isHost = Boolean(myPlayer?.isHost);

  // Show join/create notification only once per room with short duration (1800ms)
  useEffect(() => {
    if (!gameState?.roomId || notifiedRoomSet.has(gameState.roomId)) return;
    notifiedRoomSet.add(gameState.roomId);
    if (isHost) {
      showNotification('Room Ready', `Room ${gameState.roomId} created! Select rounds and add players.`, 1800);
    } else {
      showNotification('Joined Room', `You joined room ${gameState.roomId}! Fill your board and click Ready.`, 1800);
    }
  }, [gameState?.roomId, isHost]);

  // Sync initial board from server if local board is empty
  useEffect(() => {
    if (myPlayer?.board && Array.isArray(myPlayer.board) && myPlayer.board.length === 5) {
      const hasLocalNumbers = localBoard.flat().some(n => n !== 0);
      if (!hasLocalNumbers) {
        setLocalBoard(myPlayer.board);
      }
    }
  }, [myPlayer?.board]);

  useEffect(() => {
    if (isChatOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setLastReadMessageCount(messages.length);
    }
  }, [messages, isChatOpen]);

  const unreadCount = messages.length - lastReadMessageCount;

  if (!gameState) return null;

  const filledCount = localBoard.flat().filter(n => n !== 0).length;
  const isMyBoardFull = filledCount === 25;
  const isPlayerMarkedReady = Boolean(myPlayer?.ready);
  const usedNumberSet = new Set(localBoard.flat().filter(n => n !== 0));

  const syncIfComplete = (board: number[][]) => {
    if (board.flat().filter(n => n !== 0).length === 25) {
      setBoard(board);
    }
  };

  // When player modifies board, automatically un-ready on server
  const handleCellClick = (r: number, c: number) => {
    sound.playPop();
    if (myPlayer?.ready) {
      setPlayerReady(false);
    }

    const currentVal = localBoard[r][c];
    if (currentVal !== 0) {
      // Clear clicked cell and optionally pre-select the removed number for quick move
      const newBoard = localBoard.map((row, rIdx) =>
        row.map((cell, cIdx) => (rIdx === r && cIdx === c ? 0 : cell))
      );
      setLocalBoard(newBoard);
      setSelectedNumber(currentVal);
      return;
    }

    // Place explicitly chosen number from pad, or next unused 1-25 number
    let targetNum = selectedNumber && !usedNumberSet.has(selectedNumber) ? selectedNumber : null;
    if (!targetNum) {
      for (let i = 1; i <= 25; i++) {
        if (!usedNumberSet.has(i)) {
          targetNum = i;
          break;
        }
      }
    }
    if (!targetNum) return;

    const newBoard = localBoard.map((row, rIdx) =>
      row.map((cell, cIdx) => (rIdx === r && cIdx === c ? targetNum! : cell))
    );
    setLocalBoard(newBoard);
    syncIfComplete(newBoard);

    // Advance selectedNumber cleanly to next available number
    const nextUsed = new Set(newBoard.flat().filter(n => n !== 0));
    let nextChoice: number | null = null;
    for (let i = 1; i <= 25; i++) {
      if (!nextUsed.has(i)) {
        nextChoice = i;
        break;
      }
    }
    setSelectedNumber(nextChoice);
  };

  const fillRandom = () => {
    sound.playPop();
    if (myPlayer?.ready) {
      setPlayerReady(false);
    }
    setSelectedNumber(null);
    setIsShuffling(true);
    setTimeout(() => {
      const newBoard = generateBingoBoard();
      setLocalBoard(newBoard);
      setBoard(newBoard);
      setIsShuffling(false);
    }, 180);
    toast.success('Board randomized! Click READY when set.', { id: 'board-rnd', icon: '🎲' });
  };

  const autoFillRemaining = () => {
    sound.playPop();
    if (myPlayer?.ready) {
      setPlayerReady(false);
    }
    const remaining = Array.from({ length: 25 }, (_, i) => i + 1).filter(n => !usedNumberSet.has(n));
    for (let i = remaining.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
    }
    let idx = 0;
    const newBoard = localBoard.map(row =>
      row.map(cell => (cell !== 0 ? cell : remaining[idx++]))
    );
    setLocalBoard(newBoard);
    setSelectedNumber(null);
    setBoard(newBoard);
  };

  const applyPreset = (preset: 'sequential' | 'zigzag') => {
    sound.playPop();
    if (myPlayer?.ready) {
      setPlayerReady(false);
    }
    const newBoard = Array.from({ length: 5 }, (_, r) =>
      Array.from({ length: 5 }, (_, c) => {
        const col = preset === 'zigzag' && r % 2 === 1 ? 4 - c : c;
        return r * 5 + col + 1;
      })
    );
    setLocalBoard(newBoard);
    setSelectedNumber(null);
    setBoard(newBoard);
  };

  const clearBoard = () => {
    sound.playPop();
    if (myPlayer?.ready) {
      setPlayerReady(false);
    }
    const emptyBoard = Array(5).fill(null).map(() => Array(5).fill(0));
    setLocalBoard(emptyBoard);
    setSelectedNumber(1);
  };

  // Authoritative ready toggle for non-host human player
  const handleToggleReady = async () => {
    sound.playPop();
    if (!myPlayer) return;

    if (!myPlayer.ready) {
      if (!isMyBoardFull) {
        toast.error('Please complete a valid Bingo board before readying up.', { id: 'ready-err' });
        return;
      }
      setIsReadying(true);
      setBoard(localBoard);
      await setPlayerReady(true);
      setIsReadying(false);
    } else {
      setIsReadying(true);
      await setPlayerReady(false);
      setIsReadying(false);
    }
  };

  const copyRoomId = () => {
    sound.playPop();
    navigator.clipboard.writeText(gameState.roomId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success(`Copied room code: ${gameState.roomId}`, { id: 'copy-room' });
  };

  const shareInvite = async () => {
    sound.playPop();
    const inviteUrl = `${publicSiteUrl}/?room=${gameState.roomId}`;
    const shareData = {
      title: 'Bingo Royale',
      text: `Join my Bingo Royale room! Code: ${gameState.roomId}`,
      url: inviteUrl,
    };

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        // Fallback to clipboard if cancelled or rejected
      }
    }

    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success('Invite link copied! Share it with friends.', { id: 'share-room' });
    } catch {
      toast.error(`Room code: ${gameState.roomId}`, { id: 'share-room' });
    }
  };

  const shareWhatsApp = () => {
    sound.playPop();
    const inviteUrl = `${publicSiteUrl}/?room=${gameState.roomId}`;
    const text = `Join my Bingo Royale room! Code: ${gameState.roomId}\nLink: ${inviteUrl}`;
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank');
  };

  const confirmExit = () => {
    sound.playPop();
    toast.custom((t) => (
      <div className={`${t.visible ? 'animate-enter' : 'animate-leave'} max-w-sm w-full bg-panel border-3 border-fg-base arcade-shadow-lg p-5 rounded-2xl`}>
        <h3 className="text-base font-black uppercase italic tracking-wider text-fg-base mb-1.5 border-b-2 border-card-border pb-2">
          Leave Room?
        </h3>
        <p className="text-xs font-mono text-fg-base opacity-75 mb-4">
          Are you sure you want to leave room <span className="font-bold">{gameState.roomId}</span>?
        </p>
        <div className="flex gap-2">
          <button 
            type="button"
            onClick={() => toast.dismiss(t.id)} 
            className="flex-1 py-2.5 px-3 rounded-lg border-2 border-fg-base font-bold uppercase text-xs hover:bg-black/5 dark:hover:bg-white/5 active:scale-95"
          >
            Stay
          </button>
          <button 
            type="button"
            onClick={() => { toast.dismiss(t.id); leaveRoom(); }} 
            className="flex-1 py-2.5 px-3 rounded-lg bg-arcade-crimson text-white border-2 border-fg-base font-bold uppercase text-xs hover:opacity-90 active:scale-95"
          >
            Leave
          </button>
        </div>
      </div>
    ), { id: 'confirm-exit', duration: 10000 });
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    sendMessage(chatText.trim());
    setChatText('');
  };

  // Ready states
  const readyPlayersCount = gameState.players.filter(p => p.ready || p.isBot).length;
  const unreadyHumanPlayers = gameState.players.filter(p => !p.isBot && !p.isHost && !p.ready);
  const canStartGame = gameState.players.length >= 2 && unreadyHumanPlayers.length === 0 && isMyBoardFull;

  return (
    <div className="min-h-[100dvh] bg-bg-base text-fg-base flex flex-col font-sans relative pb-6 sm:pb-8 select-none">
      {/* 1. Unified Sticky Header for STEP 1 & STEP 2 */}
      <header className="sticky top-0 z-30 bg-panel/95 backdrop-blur-md border-b-2 border-fg-base px-3 sm:px-6 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))]">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          {lobbyStep === 'room' ? (
            <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
              <div className="hidden sm:flex w-8 h-8 rounded-lg bg-arcade-amber border-2 border-fg-base items-center justify-center font-black text-black text-sm shrink-0">
                B
              </div>
              <div className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-panel border-2 border-fg-base arcade-shadow-sm">
                <span className="text-[10px] font-mono font-bold uppercase text-arcade-amber">ROOM:</span>
                <span className="font-mono font-black text-sm sm:text-base tracking-widest uppercase">{gameState.roomId}</span>
                <button
                  onClick={copyRoomId}
                  className="ml-1 p-1 hover:bg-black/5 dark:hover:bg-white/5 rounded transition-colors text-fg-base cursor-pointer"
                  title="Copy Room Code"
                >
                  {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                </button>
                <button
                  onClick={shareInvite}
                  className="p-1 hover:bg-black/5 dark:hover:bg-white/5 rounded transition-colors text-arcade-amber cursor-pointer"
                  title="Share Invite Link"
                >
                  <Share2 size={14} />
                </button>
              </div>

              <div className="hidden xs:flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-panel-subtle border border-card-border text-[11px] font-mono">
                <Users size={12} className="text-arcade-amber" />
                <span>{gameState.players.length}/5</span>
              </div>

              {latencyMs !== null && (
                <div className="hidden sm:flex items-center gap-1 px-2 py-1.5 rounded-lg bg-panel-subtle border border-card-border text-[10px] font-mono" title={`Latency: ${latencyMs}ms`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${latencyMs < 100 ? 'bg-emerald-500' : latencyMs < 250 ? 'bg-amber-500' : 'bg-red-500'} animate-pulse`} />
                  <span className={`font-bold ${latencyMs < 100 ? 'text-emerald-500' : latencyMs < 250 ? 'text-amber-500' : 'text-red-500'}`}>
                    {latencyMs}ms
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => { sound.playPop(); setLobbyStep('room'); }}
                className="px-2.5 sm:px-3 py-1.5 rounded-xl border-2 border-fg-base bg-panel arcade-shadow-sm font-mono font-bold text-xs uppercase flex items-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                <ArrowLeft size={14} className="text-arcade-amber" />
                <span>Back</span>
              </button>
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-panel-subtle border border-card-border font-mono text-xs">
                <span className="opacity-60 text-[10px]">ROOM:</span>
                <strong className="font-black text-arcade-amber">{gameState.roomId}</strong>
                {latencyMs !== null && (
                  <span className={`hidden xs:inline text-[10px] font-bold ${latencyMs < 100 ? 'text-emerald-500' : latencyMs < 250 ? 'text-amber-500' : 'text-red-500'}`}>
                    • {latencyMs}ms
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Action Controls (Chat + Sound + Theme + Leave — Zero Floating Overlap!) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={() => { sound.playPop(); setIsChatOpen(true); }}
              className="relative h-8 px-2.5 rounded-lg bg-panel border-2 border-fg-base flex items-center justify-center gap-1 hover:scale-105 active:scale-95 transition-all text-fg-base cursor-pointer"
              title="Lobby Chat"
              aria-label="Open Lobby Chat"
            >
              <MessageSquare size={14} className="text-arcade-amber" />
              <span className="hidden sm:inline font-mono font-bold text-[11px] uppercase">Chat</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-arcade-crimson text-white font-mono font-bold text-[9px] animate-bounce">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              onClick={() => {
                const next = sound.toggleMute();
                setIsMuted(next);
              }}
              className="w-8 h-8 rounded-lg bg-panel border-2 border-fg-base flex items-center justify-center hover:scale-105 active:scale-95 transition-all text-fg-base cursor-pointer"
              title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
              aria-label="Toggle Sound"
            >
              {isMuted ? <VolumeX size={15} className="opacity-60" /> : <Volume2 size={15} className="text-arcade-amber" />}
            </button>

            <button
              onClick={toggleTheme}
              className="w-8 h-8 rounded-lg bg-panel border-2 border-fg-base flex items-center justify-center hover:scale-105 active:scale-95 transition-all text-fg-base cursor-pointer"
              title="Toggle Theme"
              aria-label="Toggle Theme"
            >
              {isDark ? <Sun size={15} className="text-arcade-amber" /> : <Moon size={15} />}
            </button>

            <button
              onClick={confirmExit}
              className="px-2.5 sm:px-3 py-1.5 rounded-lg border-2 border-fg-base text-arcade-crimson hover:bg-red-500/10 font-bold uppercase text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Leave Room"
            >
              <LogOut size={13} />
              <span className="hidden xs:inline">Leave</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container (Desktop Bento Grid / Mobile Clean Stack) */}
      <main className="max-w-6xl mx-auto w-full p-3 sm:p-5 lg:p-6 flex-1 flex flex-col">

        {/* STEP 1: ROOM & PLAYERS SETUP (Concept 2 Bento Grid on Desktop) */}
        {lobbyStep === 'room' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex-1 flex flex-col gap-4 lg:gap-5"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 flex-1 items-stretch">
              {/* LEFT BENTO CARD: Match Configuration & Invite */}
              <div className="lg:col-span-6 p-4 sm:p-5 rounded-2xl bg-panel border-2 border-fg-base arcade-shadow flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-2.5 border-b-2 border-card-border">
                    <h2 className="font-black uppercase tracking-wider text-xs sm:text-sm italic flex items-center gap-1.5">
                      <Shield size={15} className="text-arcade-amber" />
                      <span>Match Configuration</span>
                    </h2>
                    <span className="text-[11px] font-mono opacity-70">
                      {gameState.targetRounds === 1 ? t('singleMatch') : `${t('bestOf')} ${gameState.targetRounds}`}
                    </span>
                  </div>

                  {/* Match Length */}
                  <div>
                    <label className="block text-[10px] font-mono font-bold uppercase tracking-wider opacity-70 mb-1.5">
                      {t('matchLength')}
                    </label>
                    {isHost ? (
                      <div className="grid grid-cols-3 gap-2">
                        {[1, 3, 5].map(r => (
                          <button
                            key={r}
                            onClick={() => {
                              sound.playPop();
                              setRounds(r);
                            }}
                            className={`py-2 px-3 rounded-xl border-2 font-mono font-black text-xs uppercase tracking-wider transition-all cursor-pointer ${
                              gameState.targetRounds === r
                                ? 'border-fg-base bg-fg-base text-bg-base shadow-sm scale-[1.02]'
                                : 'border-card-border bg-panel-subtle hover:border-arcade-amber'
                            }`}
                          >
                            {r} {r === 1 ? 'Round' : 'Rounds'}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="py-2 px-3 rounded-xl border border-card-border bg-panel-subtle text-arcade-amber font-mono font-bold text-xs text-center">
                        🏆 Host selected: {gameState.targetRounds} {gameState.targetRounds === 1 ? 'Round' : 'Rounds'}
                      </div>
                    )}
                  </div>

                  {/* Game Mode Selector */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider opacity-70">
                        Game Mode
                      </span>
                      <span className="text-[10px] font-mono font-black uppercase text-arcade-amber">
                        {gameState.gameVariant === 'blitz'
                          ? '⚡ Speed Blitz (5s)'
                          : gameState.gameVariant === 'blackout'
                          ? '⬛ Blackout (All 25)'
                          : '👑 Classic (5 Lines • 15s)'}
                      </span>
                    </div>
                    {isHost && (
                      <div className="grid grid-cols-3 gap-2 font-mono text-[10px] font-black">
                        {[
                          { id: 'classic' as MatchVariant, label: 'Classic', sub: '5 Lines • 15s' },
                          { id: 'blitz' as MatchVariant, label: '⚡ Blitz', sub: '5 Lines • 5s' },
                          { id: 'blackout' as MatchVariant, label: '⬛ Blackout', sub: 'All 25 • 15s' },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              sound.playPop();
                              setGameVariant(opt.id);
                            }}
                            className={`py-2.5 px-2 rounded-xl border-2 text-center transition-all cursor-pointer ${
                              (gameState.gameVariant || 'classic') === opt.id
                                ? 'border-arcade-amber bg-arcade-amber/20 text-fg-base scale-[1.02] arcade-shadow-sm'
                                : 'border-card-border bg-panel-subtle text-fg-base/70 hover:border-fg-base'
                            }`}
                          >
                            <div className="uppercase">{opt.label}</div>
                            <div className="text-[9px] opacity-70 font-normal mt-0.5">{opt.sub}</div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Invite Friends Card (Inside Left Bento Card for Online Rooms) */}
                {gameMode !== 'local' && (
                  <div className="p-3 rounded-xl bg-panel-subtle border-2 border-dashed border-arcade-amber/60 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {qrDataUrl && (
                        <button
                          type="button"
                          onClick={() => { sound.playPop(); setIsQrModalOpen(true); }}
                          className="hidden sm:block p-1 bg-white rounded-lg border border-fg-base shrink-0 hover:scale-105 transition-transform cursor-pointer"
                          title="Enlarge Room QR Code"
                        >
                          <img src={qrDataUrl} alt="Room QR" className="w-10 h-10 block" />
                        </button>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold font-mono uppercase text-fg-base flex items-center gap-1.5">
                          <Sparkles size={13} className="text-arcade-amber shrink-0" />
                          <span className="truncate">{t('inviteFriendsTitle')}</span>
                        </div>
                        <div className="text-[11px] font-mono opacity-65 truncate">
                          {t('inviteFriendsSub')}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => { sound.playPop(); setIsQrModalOpen(true); }}
                        className="sm:hidden px-2.5 py-1.5 rounded-xl border-2 border-fg-base bg-panel font-bold uppercase text-xs font-mono flex items-center gap-1 active:scale-95 transition-all cursor-pointer"
                        title="Show Room QR Code"
                      >
                        <QrCode size={14} className="text-arcade-amber" />
                      </button>
                      <button
                        type="button"
                        onClick={shareWhatsApp}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white font-black uppercase text-xs font-mono arcade-shadow-sm flex items-center gap-1 hover:bg-emerald-500 active:scale-95 transition-all cursor-pointer"
                        title="Share on WhatsApp"
                      >
                        <MessageCircle size={13} />
                        <span>WA</span>
                      </button>
                      <button
                        type="button"
                        onClick={shareInvite}
                        className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-arcade-amber text-black font-black uppercase text-xs font-mono arcade-shadow-sm flex items-center gap-1 hover:scale-105 active:scale-95 transition-all cursor-pointer"
                        title="Share Invite via Apps"
                      >
                        <Share2 size={13} />
                        <span>Share</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* RIGHT BENTO CARD: Players & Roster */}
              <div className="lg:col-span-6 p-4 sm:p-5 rounded-2xl bg-panel border-2 border-fg-base arcade-shadow flex flex-col">
                <div className="flex items-center justify-between pb-2.5 mb-3 border-b-2 border-card-border">
                  <div className="flex items-center gap-2">
                    <Users size={16} className="text-arcade-amber" />
                    <h2 className="font-black uppercase tracking-wider text-xs sm:text-sm italic">
                      {t('playersHeader')} ({gameState.players.length}/5)
                    </h2>
                  </div>
                  <div className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    Ready: {readyPlayersCount}/{gameState.players.length}
                  </div>
                </div>

                {/* Player Rows */}
                <div className="space-y-2 flex-1">
                  {gameState.players.map((player) => {
                    const isReady = player.ready || player.isBot;
                    const isMe = player.id === myPlayer?.id;

                    return (
                      <div
                        key={player.id}
                        className={`flex items-center justify-between p-2.5 rounded-xl border-2 transition-all ${
                          isMe
                            ? 'bg-arcade-amber/10 border-arcade-amber'
                            : 'bg-panel-subtle border-card-border'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`w-8 h-8 rounded-lg border-2 flex items-center justify-center font-black text-sm shrink-0 ${
                            player.isBot
                              ? 'bg-arcade-purple text-white border-fg-base'
                              : 'bg-fg-base text-bg-base border-fg-base'
                          }`}>
                            {player.avatar || (player.isBot ? '🤖' : player.name.slice(0, 1).toUpperCase())}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-xs truncate">{player.name}</span>
                              {isMe && (
                                <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-arcade-amber text-black font-black uppercase">
                                  YOU
                                </span>
                              )}
                              {player.isHost && (
                                <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-fg-base text-bg-base font-bold uppercase">
                                  HOST
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] font-mono opacity-60">
                              {player.isBot ? 'Computer Bot' : player.connected ? 'Online' : 'Reconnecting...'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isReady ? (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-[10px] font-mono font-bold flex items-center gap-1">
                              <CheckCircle2 size={11} /> Ready
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-arcade-amber/15 text-arcade-amber border border-arcade-amber/30 text-[10px] font-mono font-bold">
                              Setting up...
                            </span>
                          )}

                          {isHost && !player.isHost && (
                            <button
                              onClick={() => { sound.playPop(); kickPlayer(player.id); }}
                              className="p-1 rounded text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                              title="Remove from room"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Add Computer Bot slot */}
                  {isHost && gameState.players.length < 5 && (
                    <button
                      onClick={() => { sound.playPop(); addBot(); }}
                      className="w-full p-2.5 rounded-xl border-2 border-dashed border-arcade-amber/50 hover:border-arcade-amber hover:bg-arcade-amber/10 text-fg-base text-xs font-mono font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <Plus size={15} className="text-arcade-amber" />
                      <span>{t('addBotBtn')} ({gameState.players.length}/5)</span>
                    </button>
                  )}

                  {/* Subtle Empty Slots on Desktop for visual balance up to 5 players */}
                  {Array.from({ length: Math.max(0, 5 - gameState.players.length - (isHost && gameState.players.length < 5 ? 1 : 0)) }).map((_, idx) => (
                    <div
                      key={`empty-${idx}`}
                      className="hidden lg:flex items-center justify-between px-3 py-2 rounded-xl border border-dashed border-card-border/70 bg-panel-subtle/30 text-[11px] font-mono opacity-45"
                    >
                      <span>Empty Slot</span>
                      <span>Waiting for player...</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Full-Width Primary CTA Bar (Zero Overlap) */}
            <button
              onClick={() => { sound.playPop(); setLobbyStep('board'); }}
              className="w-full py-3.5 px-6 bg-arcade-amber text-black font-black text-sm sm:text-base uppercase tracking-wider rounded-2xl border-2 border-fg-base arcade-shadow flex items-center justify-center gap-2 hover:brightness-105 active:translate-y-0.5 transition-all cursor-pointer"
            >
              <span>{t('setupBoardBtn')}</span>
              <ArrowRight size={18} />
            </button>
          </motion.div>
        )}

        {/* STEP 2: DEDICATED 5X5 BOARD CUSTOMIZER & START GAME */}
        {lobbyStep === 'board' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 flex-1 items-start max-w-4xl mx-auto w-full"
          >
            {/* Left / Center: Board Setup Card */}
            <div className="lg:col-span-7 w-full max-w-[400px] lg:max-w-none mx-auto p-3.5 sm:p-5 rounded-2xl bg-panel border-2 border-fg-base arcade-shadow flex flex-col items-center">
              {/* Board header controls */}
              <div className="w-full flex items-center justify-between mb-2.5 pb-2 border-b-2 border-card-border">
                <div className="text-xs font-mono font-bold uppercase flex items-center gap-1.5">
                  <Sparkles size={14} className="text-arcade-amber" />
                  <span>{t('customizeBoardTitle')}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={clearBoard}
                    className="px-2.5 py-1 rounded-lg border border-card-border hover:border-arcade-crimson text-arcade-crimson text-[11px] font-mono font-bold flex items-center gap-1 transition-colors cursor-pointer"
                    title="Clear numbers"
                  >
                    <Trash2 size={12} /> {t('clearBtn')}
                  </button>
                  <button
                    onClick={fillRandom}
                    className="px-3 py-1 rounded-lg bg-arcade-amber text-black border-2 border-fg-base arcade-shadow-sm font-mono font-black text-[11px] uppercase flex items-center gap-1 hover:brightness-105 active:scale-95 transition-all cursor-pointer"
                  >
                    <RefreshCw size={12} /> {t('randomizeBtn')}
                  </button>
                </div>
              </div>

              {/* Progress status + bar */}
              <div className="w-full mb-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="opacity-70">{t('numbersPlaced')}</span>
                  <span className={`font-black ${isMyBoardFull ? 'text-emerald-500' : 'text-arcade-amber'}`}>
                    {filledCount} / 25 {isMyBoardFull && t('completeCheck')}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-card-border/60 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isMyBoardFull ? 'bg-emerald-500' : 'bg-arcade-amber'
                    }`}
                    style={{ width: `${(filledCount / 25) * 100}%` }}
                  />
                </div>
              </div>

              {/* B-I-N-G-O Header Letters */}
              <div className="w-full max-w-[350px] grid grid-cols-5 gap-1.5 sm:gap-2 mb-1.5">
                {['B', 'I', 'N', 'G', 'O'].map((letter) => (
                  <div
                    key={letter}
                    className="text-center font-black italic text-sm sm:text-base text-arcade-amber tracking-wider"
                  >
                    {letter}
                  </div>
                ))}
              </div>

              {/* 5x5 Grid */}
              <motion.div
                animate={{ rotateY: isShuffling ? 90 : 0, scale: isShuffling ? 0.96 : 1 }}
                transition={{ duration: 0.16, ease: 'easeInOut' }}
                className="w-full max-w-[350px] grid grid-cols-5 gap-1.5 sm:gap-2"
              >
                {localBoard.map((row, rIdx) =>
                  row.map((val, cIdx) => {
                    const isFilled = val !== 0;
                    return (
                      <button
                        key={`${rIdx}-${cIdx}`}
                        onClick={() => handleCellClick(rIdx, cIdx)}
                        className={`aspect-square rounded-xl border-2 flex items-center justify-center font-black text-base sm:text-xl transition-all cursor-pointer select-none ${
                          isFilled
                            ? 'bg-panel border-2 border-fg-base text-fg-base arcade-shadow-sm hover:border-arcade-amber scale-[0.98]'
                            : selectedNumber
                            ? 'bg-arcade-amber/10 border-arcade-amber/60 border-dashed hover:border-arcade-amber text-arcade-amber/80 hover:scale-105'
                            : 'bg-panel-subtle border-card-border border-dashed hover:border-arcade-amber text-fg-base/40 hover:scale-105'
                        }`}
                      >
                        {isFilled ? val : '+'}
                      </button>
                    );
                  })
                )}
              </motion.div>
            </div>

            {/* Right: Interactive 1-25 Number Pad + Quick Presets + Start / Ready CTA */}
            <div className="lg:col-span-5 w-full max-w-[400px] lg:max-w-none mx-auto space-y-3">
              {/* Interactive Numbers Pad & Quick Presets */}
              <div className="p-3.5 rounded-2xl bg-panel border-2 border-fg-base arcade-shadow space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="font-bold uppercase opacity-75">
                    {isMyBoardFull
                      ? 'Tap any tile to swap'
                      : selectedNumber
                      ? `Placing #${selectedNumber} — tap tile`
                      : 'Tap number or tile to place'}
                  </span>
                  {!isMyBoardFull && filledCount > 0 && (
                    <button
                      type="button"
                      onClick={autoFillRemaining}
                      className="px-2 py-0.5 rounded-md bg-arcade-amber/20 border border-arcade-amber/50 text-arcade-amber font-black uppercase text-[10px] hover:bg-arcade-amber/30 transition-colors cursor-pointer"
                    >
                      Auto-Fill
                    </button>
                  )}
                </div>

                {/* 1-25 Tap Pad */}
                <div className="grid grid-cols-7 sm:grid-cols-9 lg:grid-cols-5 gap-1">
                  {Array.from({ length: 25 }, (_, i) => i + 1).map((num) => {
                    const isUsed = usedNumberSet.has(num);
                    const isSelected = selectedNumber === num && !isUsed;
                    return (
                      <button
                        key={num}
                        type="button"
                        disabled={isUsed}
                        onClick={() => {
                          sound.playPop();
                          setSelectedNumber(isSelected ? null : num);
                        }}
                        className={`h-7 sm:h-8 rounded-lg border font-mono font-black text-xs transition-all select-none ${
                          isUsed
                            ? 'border-card-border/40 bg-panel-subtle/40 text-fg-base/25 line-through cursor-default'
                            : isSelected
                            ? 'border-arcade-amber bg-arcade-amber text-black scale-105 arcade-shadow-sm cursor-pointer'
                            : 'border-card-border bg-panel-subtle text-fg-base hover:border-arcade-amber cursor-pointer'
                        }`}
                      >
                        {num}
                      </button>
                    );
                  })}
                </div>

                {/* Quick Presets Row */}
                <div className="pt-2 border-t border-card-border/60 flex items-center gap-1.5 font-mono text-[10px] font-bold">
                  <span className="opacity-60 uppercase shrink-0">Presets:</span>
                  <button
                    type="button"
                    onClick={() => applyPreset('sequential')}
                    className="flex-1 py-1 px-2 rounded-lg border border-card-border bg-panel-subtle hover:border-arcade-amber uppercase transition-colors cursor-pointer"
                  >
                    1-25
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('zigzag')}
                    className="flex-1 py-1 px-2 rounded-lg border border-card-border bg-panel-subtle hover:border-arcade-amber uppercase transition-colors cursor-pointer"
                  >
                    Zig-Zag
                  </button>
                  <button
                    type="button"
                    onClick={fillRandom}
                    className="flex-1 py-1 px-2 rounded-lg border border-arcade-amber/50 bg-arcade-amber/15 text-arcade-amber hover:bg-arcade-amber/25 uppercase transition-colors cursor-pointer"
                  >
                    Random
                  </button>
                </div>
              </div>

              <div className="hidden lg:block p-3.5 rounded-2xl bg-panel border-2 border-fg-base arcade-shadow space-y-2 text-xs font-mono">
                <div className="flex items-center justify-between pb-1.5 border-b border-card-border">
                  <span className="font-black uppercase text-arcade-amber">Match Summary</span>
                  <span>{gameState.players.length}/5 Players</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="opacity-70">Mode:</span>
                  <span className="font-bold uppercase">
                    {gameState.gameVariant === 'blitz'
                      ? '⚡ Blitz 5s'
                      : gameState.gameVariant === 'blackout'
                      ? '⬛ Blackout 25'
                      : '👑 Classic'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="opacity-70">Rounds / Ready:</span>
                  <span className="font-bold">
                    {gameState.targetRounds}R • <span className="text-emerald-500">{readyPlayersCount}/{gameState.players.length}</span>
                  </span>
                </div>
              </div>

              {/* SINGLE Action Button */}
              <div className="w-full space-y-2">
                {isHost ? (
                  (() => {
                    if (gameState.players.length < 2) {
                      return (
                        <button
                          onClick={() => { sound.playPop(); setLobbyStep('room'); }}
                          className="w-full py-3.5 px-4 bg-arcade-amber/20 border-2 border-arcade-amber text-arcade-amber font-mono font-bold text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 hover:bg-arcade-amber/30 transition-all cursor-pointer"
                        >
                          <span>⚠️ Need 2+ Players (Click to Add Bot)</span>
                        </button>
                      );
                    }
                    if (!isMyBoardFull) {
                      return (
                        <button
                          onClick={fillRandom}
                          className="w-full py-3.5 px-4 bg-arcade-amber text-black font-black text-xs uppercase tracking-wider rounded-xl border-2 border-fg-base arcade-shadow flex items-center justify-center gap-2 hover:brightness-105 active:scale-95 transition-all cursor-pointer"
                        >
                          <RefreshCw size={15} />
                          <span>Randomize to Complete ({filledCount}/25)</span>
                        </button>
                      );
                    }
                    if (unreadyHumanPlayers.length > 0) {
                      return (
                        <div className="w-full py-3.5 px-4 bg-panel border-2 border-card-border text-fg-base opacity-75 font-mono font-bold text-xs uppercase text-center rounded-xl">
                          ⏳ Waiting for {unreadyHumanPlayers[0].name} to Ready...
                        </div>
                      );
                    }
                    return (
                      <button
                        onClick={() => { sound.playVictory(); startGame(); }}
                        className="w-full py-4 px-4 bg-arcade-emerald text-black font-black text-base uppercase tracking-wider rounded-2xl border-2 border-fg-base arcade-shadow flex items-center justify-center gap-2 hover:brightness-105 active:scale-95 transition-all cursor-pointer glow-emerald"
                      >
                        <Play size={18} fill="currentColor" />
                        <span>START GAME 🚀</span>
                      </button>
                    );
                  })()
                ) : (
                  <button
                    onClick={handleToggleReady}
                    disabled={isReadying || (!isMyBoardFull && !myPlayer?.ready)}
                    className={`w-full py-4 px-4 font-black text-sm uppercase tracking-wider rounded-2xl arcade-shadow flex items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer ${
                      myPlayer?.ready
                        ? 'bg-red-600 text-white border-2 border-fg-base hover:bg-red-700'
                        : isMyBoardFull
                        ? 'bg-emerald-500 text-white border-2 border-fg-base hover:bg-emerald-600 glow-emerald'
                        : 'bg-panel text-fg-base border-2 border-fg-base opacity-40 cursor-not-allowed'
                    }`}
                  >
                    {myPlayer?.ready ? <X size={16} /> : <CheckCircle2 size={16} />}
                    <span>
                      {isReadying
                        ? 'Updating...'
                        : myPlayer?.ready
                        ? 'CANCEL READY ✕'
                        : isMyBoardFull
                        ? 'READY UP ✅'
                        : `Fill Board First (${filledCount}/25)`}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}

      </main>

      {/* In-Lobby Chat Drawer / Modal */}
      <AnimatePresence>
        {isChatOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div 
              initial={{ y: 100 }}
              animate={{ y: 0 }}
              exit={{ y: 100 }}
              className="w-full max-w-md bg-panel border-t-4 sm:border-4 border-fg-base rounded-t-3xl sm:rounded-2xl arcade-shadow-lg flex flex-col h-[70dvh] sm:h-[500px] overflow-hidden"
            >
              <div className="p-3 border-b-2 border-card-border flex items-center justify-between bg-fg-base text-bg-base">
                <div className="flex items-center gap-2">
                  <MessageSquare size={16} className="text-arcade-amber" />
                  <h3 className="font-black uppercase text-xs tracking-wider italic">Lobby Chat</h3>
                </div>
                <button 
                  onClick={() => setIsChatOpen(false)}
                  className="p-1 hover:bg-white/20 rounded text-bg-base"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Chat Messages */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2 font-mono text-xs bg-bg-base/50">
                {messages.length === 0 ? (
                  <div className="h-full flex items-center justify-center opacity-40 italic text-center p-4">
                    No chat messages yet.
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

              {/* Chat Input */}
              <form onSubmit={handleSendChat} className="p-3 border-t-2 border-card-border flex gap-2 bg-panel">
                <input 
                  type="text"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="Type a message..."
                  maxLength={100}
                  className="flex-1 px-3 py-2 rounded-lg border-2 border-card-border font-mono text-xs focus:outline-none focus:border-arcade-amber bg-panel text-fg-base"
                />
                <button 
                  type="submit" 
                  className="px-3.5 py-2 bg-fg-base text-bg-base rounded-lg hover:opacity-90 active:scale-95 transition-all cursor-pointer"
                >
                  <Send size={15} />
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* In-Person Party QR Code Modal */}
      <AnimatePresence>
        {isQrModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsQrModalOpen(false)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs bg-panel border-3 border-fg-base rounded-2xl p-5 arcade-shadow-lg flex flex-col items-center text-center select-none"
            >
              <div className="w-full flex items-center justify-between pb-2 mb-3 border-b-2 border-card-border">
                <div className="flex items-center gap-1.5 text-xs font-mono font-bold uppercase text-arcade-amber">
                  <QrCode size={16} />
                  <span>Scan to Join</span>
                </div>
                <button 
                  onClick={() => setIsQrModalOpen(false)}
                  className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer text-fg-base"
                  aria-label="Close QR Modal"
                >
                  <X size={16} />
                </button>
              </div>

              {/* QR Code Container */}
              <div className="p-3 bg-white rounded-xl border-2 border-fg-base shadow-inner mb-3">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="Room QR Code" className="w-48 h-48 block mx-auto" />
                ) : (
                  <div className="w-48 h-48 flex items-center justify-center font-mono text-xs text-black">
                    Generating QR...
                  </div>
                )}
              </div>

              <div className="text-[11px] font-mono text-fg-base opacity-75 mb-3 leading-snug">
                Point any phone camera at this code to join room <strong className="text-arcade-amber font-black uppercase">{gameState.roomId}</strong> directly.
              </div>

              <button
                type="button"
                onClick={copyRoomId}
                className="w-full py-2.5 px-3 rounded-xl bg-fg-base text-bg-base font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 hover:opacity-90 active:scale-95 transition-all cursor-pointer"
              >
                {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                <span>{copied ? 'Code Copied!' : `Copy Code: ${gameState.roomId}`}</span>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
