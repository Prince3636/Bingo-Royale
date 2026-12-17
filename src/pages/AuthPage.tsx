import React, { useState } from 'react';
import { useGame } from '../contexts/GameContext';
import { Trophy, Plus, LogIn, Users, Sparkles, ArrowLeft, Gamepad2, Wifi, WifiOff, X, ShieldCheck, BookOpen, Zap, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { sound } from '../utils/sound';
import { PrivacyModal } from '../components/PrivacyModal';
import { useLanguage } from '../contexts/LanguageContext';
import { MatchVariant } from '../types/game';

export const AuthPage: React.FC = () => {
  const { t } = useLanguage();
  const {
    playerName,
    setPlayerName,
    createRoom,
    joinRoom,
    joinQuickMatch,
    cancelQuickMatch,
    quickMatchState,
    error,
    setError,
    connectionStatus,
    setGameMode
  } = useGame();
  const [roomId, setRoomId] = useState('');
  const [mode, setMode] = useState<'initial' | 'create' | 'join' | 'quickmatch'>('initial');
  const [createVariant, setCreateVariant] = useState<MatchVariant>('classic');
  const [isSlowConnecting, setIsSlowConnecting] = useState(false);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
  const [qmCountdown, setQmCountdown] = useState<number>(10);

  const isConnected = connectionStatus === 'connected';

  // Support direct invite links (?room=ABCDEF or ?join=ABCDEF)
  React.useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('room') || params.get('join');
      if (code) {
        setRoomId(code.trim().toUpperCase());
        setMode('join');
      }
    } catch {
      // Ignore if URLSearchParams is unavailable
    }
  }, []);

  React.useEffect(() => {
    if (isConnected) {
      setIsSlowConnecting(false);
      return;
    }
    const timer = setTimeout(() => {
      setIsSlowConnecting(true);
    }, 3500);
    return () => clearTimeout(timer);
  }, [isConnected]);

  React.useEffect(() => {
    if (!quickMatchState?.searching) {
      setQmCountdown(10);
      return;
    }
    const update = () => {
      const elapsed = Date.now() - quickMatchState.startedAt;
      const rem = Math.max(0, Math.ceil((quickMatchState.timeoutMs - elapsed) / 1000));
      setQmCountdown(rem);
    };
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [quickMatchState]);

  const handleQuickMatch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    sound.playPop();
    if (!isConnected) return setError('Connecting to server... Please wait a second.');
    const cleanName = playerName.trim();
    if (!cleanName) {
      setMode('quickmatch');
      return;
    }
    await joinQuickMatch(cleanName);
  };

  const handleCancelQuickMatch = async () => {
    sound.playPop();
    await cancelQuickMatch();
    setMode('initial');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    sound.playPop();
    if (!isConnected) return setError('Connecting to server... Please wait a second.');
    if (!playerName.trim()) return setError('Please enter your nickname');
    createRoom(playerName.trim(), createVariant);
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    sound.playPop();
    const cleanName = playerName.trim();
    const cleanRoomId = roomId.trim().toUpperCase();
    
    if (!isConnected) return setError('Connecting to server... Please wait a second.');
    if (!cleanName) return setError('Please enter your nickname');
    if (!cleanRoomId) return setError('Please enter a 6-letter Room Code');
    joinRoom(cleanRoomId, cleanName);
  };

  const setModeWithSound = (newMode: 'initial' | 'create' | 'join' | 'quickmatch') => {
    sound.playPop();
    setError(null);
    setMode(newMode);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-bg-base px-4 pb-6 pt-14 sm:pt-16 md:p-8 font-sans relative overflow-x-hidden">
      {/* Background Decorative Ambient Gradients */}
      <div className="absolute top-1/4 -left-20 w-72 h-72 bg-arcade-amber/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-20 w-72 h-72 bg-arcade-purple/10 rounded-full blur-3xl pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-[420px] md:max-w-3xl bg-panel border-3 border-fg-base arcade-shadow-lg p-4 sm:p-6 md:p-7 relative z-10 rounded-2xl"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-7 items-start">
          {/* Left Column (Branding + Server Status + Modes Summary on Desktop) */}
          <div className="md:col-span-5 space-y-4">
            {/* Top Header & Branding */}
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-arcade-amber border-2 border-fg-base arcade-shadow-sm flex items-center justify-center shrink-0 text-black">
                <Trophy className="w-6 h-6 sm:w-7 sm:h-7" />
              </div>
              <div>
                <div className="flex items-center gap-1 text-[10px] font-mono font-bold uppercase tracking-wider text-arcade-amber">
                  <Sparkles size={11} />
                  <span>{t('subtitle')}</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black tracking-tight uppercase italic leading-none text-fg-base">
                  {t('appName')}
                </h1>
              </div>
            </div>

            {/* Server Connection Status Badge */}
            <div className="flex flex-col gap-1 px-3 py-2 rounded-lg bg-panel-subtle border border-card-border text-[11px] font-mono">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {isConnected ? (
                    <>
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                      </span>
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">Online</span>
                    </>
                  ) : (
                    <>
                      <span className="w-2.5 h-2.5 rounded-full bg-arcade-amber animate-pulse" />
                      <span className="font-semibold text-arcade-amber">
                        {connectionStatus === 'reconnecting' ? 'Reconnecting...' : 'Connecting...'}
                      </span>
                    </>
                  )}
                </div>
                <span className="text-fg-base opacity-50 flex items-center gap-1">
                  {isConnected ? <Wifi size={12} /> : <WifiOff size={12} />}
                  <span>v2.0</span>
                </span>
              </div>
              {!isConnected && isSlowConnecting && (
                <div className="text-[10px] text-arcade-amber font-semibold pt-1 border-t border-card-border/50 animate-pulse">
                  ⏳ Server waking up (~30s)...
                </div>
              )}
            </div>

            {/* Desktop Rulesets Summary */}
            <div className="hidden md:block p-3.5 rounded-xl bg-panel-subtle border border-card-border space-y-2 text-xs font-mono">
              <div className="text-[10px] font-black uppercase tracking-wider text-arcade-amber">Modes</div>
              <div className="flex items-center justify-between opacity-85">
                <span>Classic</span>
                <span className="opacity-60">5 Lines • 15s</span>
              </div>
              <div className="flex items-center justify-between opacity-85">
                <span>⚡ Speed Blitz</span>
                <span className="opacity-60">5 Lines • 5s</span>
              </div>
              <div className="flex items-center justify-between opacity-85">
                <span>⬛ Blackout</span>
                <span className="opacity-60">All 25 • 15s</span>
              </div>
            </div>
          </div>

          {/* Right Column (Play Actions & Forms) */}
          <div className="md:col-span-7">

        {/* Error Alert Box with Dismiss Button */}
        {error && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-5 p-3 rounded-xl bg-red-500/10 border-2 border-red-500/40 text-red-600 dark:text-red-400 text-xs font-mono font-bold flex items-center justify-between gap-2"
          >
            <span className="flex-1 leading-snug">⚠️ {error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="p-1 rounded-md hover:bg-red-500/20 text-red-600 dark:text-red-400 transition-colors shrink-0"
              aria-label="Dismiss error"
            >
              <X size={15} />
            </button>
          </motion.div>
        )}

        <AnimatePresence mode="wait">
          {quickMatchState?.searching ? (
            <motion.div
              key="quickmatch-searching"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="p-5 rounded-2xl border-2 border-arcade-amber bg-arcade-amber/10 text-center space-y-4"
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-arcade-amber text-black border-2 border-fg-base flex items-center justify-center arcade-shadow-sm">
                <Loader2 size={28} className="animate-spin" />
              </div>
              <div>
                <h2 className="text-lg font-black uppercase italic tracking-wide text-fg-base">
                  {t('findingOnlinePlayers')}
                </h2>
                <p className="text-xs font-mono opacity-80 mt-1">
                  {t('playersInQueue')} <strong className="text-arcade-amber">{quickMatchState.playersWaiting}</strong>
                </p>
                <p className="text-xs font-mono text-arcade-amber font-bold mt-2">
                  {qmCountdown > 0
                    ? `${t('botsStartIn')} ${qmCountdown}s...`
                    : t('botsStartingNow')}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCancelQuickMatch}
                className="w-full py-3 px-4 rounded-xl border-2 border-fg-base bg-panel text-arcade-crimson font-black uppercase text-xs tracking-wider hover:bg-red-500/10 active:scale-95 transition-all cursor-pointer"
              >
                {t('cancelSearch')}
              </button>
            </motion.div>
          ) : mode === 'initial' && (
            <motion.div 
              key="initial-view"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              className="space-y-3.5"
            >
              <button
                type="button"
                onClick={() => handleQuickMatch()}
                className="w-full py-4 px-5 bg-arcade-amber text-black font-black text-base sm:text-lg uppercase tracking-wider rounded-xl border-2 border-fg-base arcade-shadow hover:scale-[1.01] active:translate-y-0.5 transition-all flex items-center justify-center gap-3 cursor-pointer"
              >
                <Zap size={22} className="fill-current" />
                <span>{t('quickMatchAuto')}</span>
              </button>

              <button 
                onClick={() => setModeWithSound('create')}
                className="w-full py-4 px-5 bg-fg-base text-bg-base font-black text-base sm:text-lg uppercase tracking-wider rounded-xl arcade-shadow hover:scale-[1.01] active:translate-y-0.5 transition-all flex items-center justify-center gap-3 group"
              >
                <Plus size={22} className="text-arcade-amber group-hover:rotate-90 transition-transform duration-200" />
                <span>{t('createNewRoom')}</span>
              </button>

              <button 
                onClick={() => setModeWithSound('join')}
                className="w-full py-4 px-5 bg-panel border-2 border-fg-base text-fg-base font-black text-base sm:text-lg uppercase tracking-wider rounded-xl arcade-shadow hover:scale-[1.01] active:translate-y-0.5 transition-all flex items-center justify-center gap-3"
              >
                <LogIn size={22} className="text-arcade-amber" />
                <span>{t('joinWithCode')}</span>
              </button>

              <button
                type="button"
                onClick={() => { sound.playPop(); setGameMode(null); }}
                className="w-full py-2.5 px-4 rounded-xl border-2 border-card-border hover:border-fg-base text-xs font-mono font-bold uppercase tracking-wider text-fg-base opacity-75 hover:opacity-100 flex items-center justify-center gap-2 transition-all active:scale-98"
              >
                <ArrowLeft size={14} />
                <span>{t('changeGameMode')}</span>
              </button>

              <div className="pt-2 flex items-center justify-center gap-4 text-[11px] font-mono opacity-60 text-center">
                <span className="flex items-center gap-1">
                  <Gamepad2 size={13} /> {t('playersCountBadge')}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Users size={13} /> {t('botsSupported')}
                </span>
              </div>
            </motion.div>
          )}

          {!quickMatchState?.searching && (mode === 'create' || mode === 'join' || mode === 'quickmatch') && (
            <motion.form 
              key="form-view"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              onSubmit={mode === 'create' ? handleCreate : mode === 'join' ? handleJoin : handleQuickMatch} 
              className="space-y-4"
            >
              <div>
                <label className="block text-[11px] font-mono font-bold uppercase tracking-wider opacity-70 mb-1.5">
                  {t('yourNickname')}
                </label>
                <input 
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder={t('nicknamePlaceholder')}
                  maxLength={24}
                  className="w-full px-4 py-3.5 rounded-xl border-2 border-fg-base font-mono text-base focus:outline-none focus:border-arcade-amber bg-panel text-fg-base transition-colors"
                  autoFocus
                />
              </div>

              {mode === 'create' && (
                <div>
                  <label className="block text-[11px] font-mono font-bold uppercase tracking-wider opacity-70 mb-1.5">
                    Game Ruleset
                  </label>
                  <div className="grid grid-cols-3 gap-2 font-mono text-[11px] font-black">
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
                          setCreateVariant(opt.id);
                        }}
                        className={`py-2 px-2 rounded-xl border-2 text-center transition-all cursor-pointer ${
                          createVariant === opt.id
                            ? 'border-arcade-amber bg-arcade-amber/20 text-fg-base scale-[1.02]'
                            : 'border-card-border bg-panel-subtle text-fg-base/70 hover:border-fg-base'
                        }`}
                      >
                        <div className="uppercase">{opt.label}</div>
                        <div className="text-[9px] opacity-70 font-normal mt-0.5">{opt.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {mode === 'join' && (
                <div>
                  <label className="block text-[11px] font-mono font-bold uppercase tracking-wider opacity-70 mb-1.5">
                    {t('roomCodeLabel')}
                  </label>
                  <input 
                    type="text"
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                    placeholder="e.g. BINGO1"
                    maxLength={10}
                    className="w-full px-4 py-3.5 rounded-xl border-2 border-fg-base font-mono text-base tracking-widest uppercase focus:outline-none focus:border-arcade-amber bg-panel text-fg-base transition-colors"
                  />
                </div>
              )}

              <div className="flex gap-2.5 pt-1">
                <button 
                  type="button"
                  onClick={() => setModeWithSound('initial')}
                  className="px-4 py-3.5 rounded-xl border-2 border-fg-base font-bold uppercase tracking-wider text-xs sm:text-sm hover:bg-black/5 dark:hover:bg-white/5 active:translate-y-0.5 transition-all flex items-center justify-center gap-1.5"
                >
                  <ArrowLeft size={16} />
                  <span>{t('backBtn')}</span>
                </button>
                <button 
                  type="submit"
                  className="flex-1 py-3.5 px-4 bg-fg-base text-bg-base font-black uppercase tracking-wider text-sm sm:text-base rounded-xl arcade-shadow hover:scale-[1.01] active:translate-y-0.5 transition-all flex items-center justify-center gap-2"
                >
                  {mode === 'create' ? (
                    <>
                      <Plus size={18} className="text-arcade-amber" />
                      <span>{t('createRoomBtn')}</span>
                    </>
                  ) : mode === 'join' ? (
                    <>
                      <LogIn size={18} className="text-arcade-amber" />
                      <span>{t('joinRoomBtn')}</span>
                    </>
                  ) : (
                    <>
                      <Zap size={18} className="text-arcade-amber" />
                      <span>{t('findMatchBtn')}</span>
                    </>
                  )}
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
          </div>
        </div>
      </motion.div>

      {/* Footer Tagline & Crawl-Friendly Links */}
      <div className="mt-5 flex flex-col items-center gap-1.5 text-center">
        <div className="flex items-center justify-center flex-wrap gap-3 text-xs font-mono">
          <a
            href="/how-to-play.html"
            className="text-fg-base opacity-75 hover:opacity-100 hover:text-arcade-amber flex items-center gap-1 underline transition-all"
          >
            <BookOpen size={12} />
            <span>{t('howToPlayRules')}</span>
          </a>
          <span className="opacity-30">•</span>
          <a
            href="/privacy"
            onClick={(e) => {
              e.preventDefault();
              sound.playPop();
              setIsPrivacyOpen(true);
            }}
            className="text-fg-base opacity-75 hover:opacity-100 hover:text-arcade-amber flex items-center gap-1 underline transition-all cursor-pointer"
          >
            <ShieldCheck size={12} />
            <span>{t('privacyFairPlay')}</span>
          </a>
        </div>
        <p className="text-[11px] font-mono text-fg-base opacity-40">
          {t('footerModeTagline')}
        </p>
      </div>

      <PrivacyModal isOpen={isPrivacyOpen} onClose={() => setIsPrivacyOpen(false)} />
    </div>
  );
};

