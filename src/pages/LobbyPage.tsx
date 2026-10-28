import React, { useState, useEffect, useRef } from 'react';
import { useGame } from '../contexts/GameContext';
import { useTheme } from '../contexts/ThemeContext';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, Play, LogOut, Copy, RefreshCw, Trash2, CheckCircle2, 
  Bot, Shield, BookOpen, Sparkles, Check, MessageSquare, 
  Send, X, Plus, Edit3, Volume2, VolumeX, Sun, Moon, ArrowRight, ArrowLeft
} from 'lucide-react';
import { generateBingoBoard } from '../utils/bingo';
import toast from 'react-hot-toast';
import { sound } from '../utils/sound';

// Track room notifications globally to prevent duplicate messages across StrictMode mounts
const notifiedRoomSet = new Set<string>();

export const LobbyPage: React.FC = () => {
  const { 
    gameState, messages, sendMessage, startGame, addBot, kickPlayer, 
    leaveRoom, socket, playerId, playerName, setBoard, setPlayerReady, setRounds, showNotification 
  } = useGame();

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

  // When player modifies board, automatically un-ready on server
  const handleCellClick = (r: number, c: number) => {
    sound.playPop();
    if (myPlayer?.ready) {
      setPlayerReady(false);
    }

    const currentVal = localBoard[r][c];
    if (currentVal !== 0) {
      // Clear clicked cell
      const newBoard = localBoard.map((row, rIdx) => 
        row.map((cell, cIdx) => (rIdx === r && cIdx === c ? 0 : cell))
      );
      setLocalBoard(newBoard);
      return;
    }

    // Find next available number in order 1-25
    const usedNumbers = localBoard.flat().filter(n => n !== 0);
    for (let i = 1; i <= 25; i++) {
      if (!usedNumbers.includes(i)) {
        const newBoard = localBoard.map((row, rIdx) => 
          row.map((cell, cIdx) => (rIdx === r && cIdx === c ? i : cell))
        );
        setLocalBoard(newBoard);
        break;
      }
    }
  };

  const fillRandom = () => {
    sound.playPop();
    if (myPlayer?.ready) {
      setPlayerReady(false);
    }
    const newBoard = generateBingoBoard();
    setLocalBoard(newBoard);
    setBoard(newBoard);
    toast.success('Board randomized! Click READY when set.', { id: 'board-rnd', icon: '🎲' });
  };

  const clearBoard = () => {
    sound.playPop();
    if (myPlayer?.ready) {
      setPlayerReady(false);
    }
    const emptyBoard = Array(5).fill(null).map(() => Array(5).fill(0));
    setLocalBoard(emptyBoard);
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
    <div className="min-h-[100dvh] bg-bg-base text-fg-base flex flex-col font-sans relative pb-20 sm:pb-8 select-none">
      {/* 1. Top Header for STEP 1: ROOM & PLAYERS */}
      {lobbyStep === 'room' && (
        <header className="sticky top-0 z-30 bg-panel/95 backdrop-blur-md border-b-2 border-fg-base px-3 sm:px-6 py-2.5">
          <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
            {/* Room Code Badge */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-panel border-2 border-fg-base arcade-shadow-sm">
                <span className="text-[10px] font-mono font-bold uppercase text-arcade-amber">ROOM:</span>
                <span className="font-mono font-black text-sm sm:text-base tracking-widest uppercase">{gameState.roomId}</span>
                <button 
                  onClick={copyRoomId} 
                  className="ml-1 p-1 hover:bg-black/5 dark:hover:bg-white/5 rounded transition-colors text-fg-base"
                  title="Copy Room Code"
                >
                  {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                </button>
              </div>
              
              <div className="hidden xs:flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-panel border border-card-border text-[11px] font-mono">
                <Users size={12} className="text-arcade-amber" />
                <span>{gameState.players.length}/5</span>
              </div>
            </div>

            {/* Action Controls (Sound + Theme + Exit) */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                onClick={() => {
                  const next = sound.toggleMute();
                  setIsMuted(next);
                }}
                className="w-8 h-8 rounded-lg bg-panel border-2 border-fg-base flex items-center justify-center hover:scale-105 active:scale-95 transition-all text-fg-base"
                title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
                aria-label="Toggle Sound"
              >
                {isMuted ? <VolumeX size={15} className="opacity-60" /> : <Volume2 size={15} className="text-arcade-amber" />}
              </button>

              <button
                onClick={toggleTheme}
                className="w-8 h-8 rounded-lg bg-panel border-2 border-fg-base flex items-center justify-center hover:scale-105 active:scale-95 transition-all text-fg-base"
                title="Toggle Theme"
                aria-label="Toggle Theme"
              >
                {isDark ? <Sun size={15} className="text-arcade-amber" /> : <Moon size={15} />}
              </button>

              <button 
                onClick={confirmExit}
                className="px-2.5 sm:px-3 py-1.5 rounded-lg border-2 border-fg-base text-arcade-crimson hover:bg-red-500/10 font-bold uppercase text-xs flex items-center gap-1.5 transition-colors"
                title="Leave Room"
              >
                <LogOut size={13} />
                <span className="hidden xs:inline">Leave</span>
              </button>
            </div>
          </div>
        </header>
      )}

      {/* 2. Top Header for STEP 2: DEDICATED 5X5 BOARD CUSTOMIZER */}
      {lobbyStep === 'board' && (
        <header className="sticky top-0 z-30 bg-panel/95 backdrop-blur-md border-b-2 border-fg-base px-3 sm:px-6 py-2.5">
          <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
            {/* Back to Room button */}
            <button
              onClick={() => { sound.playPop(); setLobbyStep('room'); }}
              className="px-2.5 sm:px-3 py-1.5 rounded-xl border-2 border-fg-base bg-panel arcade-shadow-sm font-mono font-bold text-xs uppercase flex items-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              <ArrowLeft size={14} className="text-arcade-amber" />
              <span>Back to Room</span>
            </button>

            {/* Room Indicator Pill */}
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-panel border border-card-border font-mono text-xs">
              <span className="opacity-60 text-[10px]">ROOM:</span>
              <strong className="font-black text-arcade-amber">{gameState.roomId}</strong>
            </div>

            {/* Action Controls (Sound + Theme + Exit) */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                onClick={() => {
                  const next = sound.toggleMute();
                  setIsMuted(next);
                }}
                className="w-8 h-8 rounded-lg bg-panel border-2 border-fg-base flex items-center justify-center hover:scale-105 active:scale-95 transition-all text-fg-base"
                title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
                aria-label="Toggle Sound"
              >
                {isMuted ? <VolumeX size={15} className="opacity-60" /> : <Volume2 size={15} className="text-arcade-amber" />}
              </button>

              <button
                onClick={toggleTheme}
                className="w-8 h-8 rounded-lg bg-panel border-2 border-fg-base flex items-center justify-center hover:scale-105 active:scale-95 transition-all text-fg-base"
                title="Toggle Theme"
                aria-label="Toggle Theme"
              >
                {isDark ? <Sun size={15} className="text-arcade-amber" /> : <Moon size={15} />}
              </button>

              <button 
                onClick={confirmExit}
                className="px-2.5 sm:px-3 py-1.5 rounded-lg border-2 border-fg-base text-arcade-crimson hover:bg-red-500/10 font-bold uppercase text-xs flex items-center gap-1.5 transition-colors"
                title="Leave Room"
              >
                <LogOut size={13} />
                <span className="hidden xs:inline">Leave</span>
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Main Content Container (No toggle bar at top!) */}
      <main className="max-w-xl mx-auto w-full p-3 sm:p-5 flex-1 flex flex-col">

        {/* STEP 1: ROOM & PLAYERS SETUP */}
        {lobbyStep === 'room' && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4 flex-1 flex flex-col"
          >
            {/* Match Rounds Card */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-panel border-2 border-fg-base arcade-shadow">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-mono font-bold uppercase flex items-center gap-1.5 text-arcade-amber">
                  <Shield size={14} /> Match Length:
                </span>
                <span className="text-[11px] font-mono opacity-70">
                  {gameState.targetRounds === 1 ? 'Single Match' : `Best of ${gameState.targetRounds}`}
                </span>
              </div>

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
                          : 'border-card-border bg-panel hover:border-arcade-amber'
                      }`}
                    >
                      {r} {r === 1 ? 'Round' : 'Rounds'}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="py-2 px-3 rounded-xl border border-card-border bg-panel text-arcade-amber font-mono font-bold text-xs text-center">
                  🏆 Host selected: {gameState.targetRounds} {gameState.targetRounds === 1 ? 'Round' : 'Rounds'}
                </div>
              )}
            </div>

            {/* Players List Card */}
            <div className="p-4 rounded-2xl bg-panel border-2 border-fg-base arcade-shadow flex-1 flex flex-col">
              <div className="flex items-center justify-between pb-2 mb-3 border-b-2 border-card-border">
                <div className="flex items-center gap-2">
                  <Users size={16} className="text-arcade-amber" />
                  <h2 className="font-black uppercase tracking-wider text-xs sm:text-sm italic">
                    Room Players ({gameState.players.length}/5)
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
                        <div className={`w-8 h-8 rounded-lg border-2 flex items-center justify-center font-black text-xs shrink-0 ${
                          player.isBot 
                            ? 'bg-arcade-purple text-white border-fg-base' 
                            : 'bg-fg-base text-bg-base border-fg-base'
                        }`}>
                          {player.isBot ? <Bot size={15} /> : player.name.slice(0, 1).toUpperCase()}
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

                        {/* Kick player/bot button for host */}
                        {isHost && !player.isHost && (
                          <button
                            onClick={() => { sound.playPop(); kickPlayer(player.id); }}
                            className="p-1 rounded text-red-500 hover:bg-red-500/10 transition-colors"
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
                    className="w-full p-2.5 rounded-xl border-2 border-dashed border-card-border hover:border-arcade-amber hover:bg-arcade-amber/5 text-fg-base text-xs font-mono font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Plus size={15} className="text-arcade-amber" />
                    <span>Add Computer Bot ({gameState.players.length}/5)</span>
                  </button>
                )}
              </div>

              {/* Step 1 Next Action Button */}
              <div className="pt-4 border-t-2 border-card-border mt-4">
                <button
                  onClick={() => { sound.playPop(); setLobbyStep('board'); }}
                  className="w-full py-3.5 px-4 bg-fg-base text-bg-base font-black text-sm uppercase tracking-wider rounded-xl arcade-shadow flex items-center justify-center gap-2 hover:scale-[1.01] active:translate-y-0.5 transition-all cursor-pointer"
                >
                  <span>Next: Setup 5x5 Board</span>
                  <ArrowRight size={17} className="text-arcade-amber" />
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* STEP 2: DEDICATED 5X5 BOARD CUSTOMIZER & START GAME */}
        {lobbyStep === 'board' && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="space-y-4 flex-1 flex flex-col items-center"
          >
            {/* Board Setup Card */}
            <div className="w-full max-w-[380px] p-4 sm:p-5 rounded-2xl bg-panel border-2 border-fg-base arcade-shadow flex flex-col items-center">
              
              {/* Board header controls */}
              <div className="w-full flex items-center justify-between mb-3 pb-2 border-b-2 border-card-border">
                <div className="text-xs font-mono font-bold uppercase flex items-center gap-1.5">
                  <Sparkles size={14} className="text-arcade-amber" />
                  <span>Customize Board:</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={clearBoard}
                    className="px-2.5 py-1 rounded-lg border border-card-border hover:border-arcade-crimson text-arcade-crimson text-[11px] font-mono font-bold flex items-center gap-1 transition-colors cursor-pointer"
                    title="Clear numbers"
                  >
                    <Trash2 size={12} /> Clear
                  </button>
                  <button
                    onClick={fillRandom}
                    className="px-3 py-1 rounded-lg bg-arcade-amber text-black border-2 border-fg-base arcade-shadow-sm font-mono font-black text-[11px] uppercase flex items-center gap-1 hover:brightness-105 active:scale-95 transition-all cursor-pointer"
                  >
                    <RefreshCw size={12} /> Randomize
                  </button>
                </div>
              </div>

              {/* Progress status */}
              <div className="w-full flex items-center justify-between mb-3 text-xs font-mono">
                <span className="opacity-70">Numbers Placed:</span>
                <span className={`font-black ${isMyBoardFull ? 'text-emerald-500' : 'text-arcade-amber'}`}>
                  {filledCount} / 25 {isMyBoardFull && '✓ Complete'}
                </span>
              </div>

              {/* 5x5 Grid */}
              <div className="w-full grid grid-cols-5 gap-2 mb-4">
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
                            : 'bg-panel-subtle border-card-border border-dashed hover:border-arcade-amber text-fg-base/40 hover:scale-105'
                        }`}
                      >
                        {isFilled ? val : '+'}
                      </button>
                    );
                  })
                )}
              </div>

              {/* SINGLE Action Button (No duplicates!) */}
              <div className="w-full space-y-2">
                  {isHost ? (
                    (() => {
                      if (gameState.players.length < 2) {
                        return (
                          <button
                            onClick={() => { sound.playPop(); setLobbyStep('room'); }}
                            className="w-full py-3 px-4 bg-arcade-amber/20 border-2 border-arcade-amber text-arcade-amber font-mono font-bold text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 hover:bg-arcade-amber/30 transition-all cursor-pointer"
                          >
                            <span>⚠️ Need 2+ Players (Click to Add Bot)</span>
                          </button>
                        );
                      }
                      if (!isMyBoardFull) {
                        return (
                          <button
                            onClick={fillRandom}
                            className="w-full py-3 px-4 bg-arcade-amber text-black font-black text-xs uppercase tracking-wider rounded-xl arcade-shadow flex items-center justify-center gap-2 hover:brightness-105 active:scale-95 transition-all cursor-pointer"
                          >
                            <RefreshCw size={15} />
                            <span>Click Randomize to complete your board ({filledCount}/25)</span>
                          </button>
                        );
                      }
                      if (unreadyHumanPlayers.length > 0) {
                        return (
                          <div className="w-full py-3 px-4 bg-panel border-2 border-card-border text-fg-base opacity-75 font-mono font-bold text-xs uppercase text-center rounded-xl">
                            ⏳ Waiting for {unreadyHumanPlayers[0].name} to click Ready...
                          </div>
                        );
                      }
                      return (
                        <button
                          onClick={() => { sound.playVictory(); startGame(); }}
                          className="w-full py-3.5 px-4 bg-arcade-emerald text-black font-black text-base uppercase tracking-wider rounded-xl arcade-shadow flex items-center justify-center gap-2 hover:brightness-105 active:scale-95 transition-all cursor-pointer glow-emerald"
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
                      className={`w-full py-3.5 px-4 font-black text-sm uppercase tracking-wider rounded-xl arcade-shadow flex items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer ${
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

      {/* Floating Chat Button (Bottom-Right, safe from action buttons) */}
      <button
        onClick={() => { sound.playPop(); setIsChatOpen(true); }}
        className="fixed bottom-4 right-4 z-40 w-11 h-11 rounded-xl bg-panel border-2 border-fg-base arcade-shadow flex items-center justify-center hover:scale-105 active:scale-95 transition-all text-fg-base"
        title="Open Chat"
        aria-label="Open Chat"
      >
        <MessageSquare size={18} className="text-arcade-amber" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-arcade-crimson text-white font-mono font-bold text-[10px] flex items-center justify-center animate-bounce">
            {unreadCount}
          </span>
        )}
      </button>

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
    </div>
  );
};
