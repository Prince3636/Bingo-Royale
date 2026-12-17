import React, { useState, useEffect } from 'react';
import { useGame } from '../contexts/GameContext';
import { useLanguage } from '../contexts/LanguageContext';
import { Trophy, Globe, Wifi, Sparkles, Gamepad2, Smartphone, ShieldCheck, Download, X, Check, Palette, BookOpen } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { sound } from '../utils/sound';
import { isNative } from '../utils/mobile';
import { statsManager, getLevelInfo } from '../utils/stats';
import { achievementManager, Achievement } from '../utils/achievements';
import { PrivacyModal } from '../components/PrivacyModal';

const AVATARS = ['👑', '⚡', '🦊', '🐯', '🚀', '💎', '🔥', '🎮'];
const THEMES = [
  { id: 'amber', name: 'Gold', dot: 'bg-amber-500' },
  { id: 'cyberpunk', name: 'Cyber', dot: 'bg-purple-500' },
  { id: 'emerald', name: 'Matrix', dot: 'bg-emerald-500' },
  { id: 'ocean', name: 'Ocean', dot: 'bg-cyan-500' },
] as const;

const THEME_ACCENTS: Record<string, { ring: string; border: string; bg: string }> = {
  amber: { ring: 'ring-arcade-amber', border: 'border-arcade-amber', bg: 'bg-arcade-amber/15' },
  cyberpunk: { ring: 'ring-pink-500', border: 'border-pink-500', bg: 'bg-pink-500/15' },
  emerald: { ring: 'ring-emerald-400', border: 'border-emerald-400', bg: 'bg-emerald-500/15' },
  ocean: { ring: 'ring-cyan-400', border: 'border-cyan-400', bg: 'bg-cyan-500/15' },
};

const THEME_GLOWS: Record<string, { top: string; bottom: string }> = {
  amber: { top: 'bg-amber-500/15', bottom: 'bg-purple-500/15' },
  cyberpunk: { top: 'bg-fuchsia-500/20', bottom: 'bg-purple-600/20' },
  emerald: { top: 'bg-emerald-500/20', bottom: 'bg-teal-600/15' },
  ocean: { top: 'bg-cyan-500/20', bottom: 'bg-blue-600/20' }
};

export const ModeSelectionPage: React.FC = () => {
  const { setGameMode, playerName, setPlayerName, playerAvatar, setPlayerAvatar, boardTheme, setBoardTheme } = useGame();
  const { t } = useLanguage();
  const stats = statsManager.get();
  const levelInfo = getLevelInfo(stats.xp);
  const achievements = achievementManager.getAll();
  const unlockedAchievementsCount = achievements.filter(a => a.unlockedAt).length;

  const [isAchievementsOpen, setIsAchievementsOpen] = useState(false);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [isInstallDismissed, setIsInstallDismissed] = useState(false);

  // Web-Only Install Prompt detection (NEVER shown if in native Android app or already installed)
  useEffect(() => {
    if (isNative) return;

    const isStandalone = typeof window !== 'undefined' && (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true
    );
    if (isStandalone) return;

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleInstallClick = () => {
    if (!installPrompt) return;
    sound.playPop();
    installPrompt.prompt();
    installPrompt.userChoice.then(() => {
      setInstallPrompt(null);
    });
  };

  const handleSelectMode = (mode: 'online' | 'local') => {
    sound.playPop();
    setGameMode(mode);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-bg-base px-4 pb-6 pt-14 sm:pt-16 md:p-8 font-sans relative overflow-x-hidden select-none">
      {/* Background Decorative Ambient Gradients (Dynamic with Theme) */}
      <div className={`absolute top-1/4 -left-20 w-72 h-72 ${THEME_GLOWS[boardTheme]?.top || 'bg-arcade-amber/10'} rounded-full blur-3xl pointer-events-none transition-colors duration-500`} />
      <div className={`absolute bottom-1/4 -right-20 w-72 h-72 ${THEME_GLOWS[boardTheme]?.bottom || 'bg-arcade-purple/10'} rounded-full blur-3xl pointer-events-none transition-colors duration-500`} />

      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-[420px] md:max-w-4xl bg-panel border-3 border-fg-base arcade-shadow-lg p-4 sm:p-5 md:p-7 relative z-10 rounded-2xl"
      >
        {/* Top Header & Branding */}
        <div className="flex items-center justify-between gap-3 mb-4 md:mb-6 md:pb-4 md:border-b-2 md:border-card-border">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-arcade-amber border-2 border-fg-base arcade-shadow-sm flex items-center justify-center shrink-0 text-black">
              <Trophy className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>
            <div>
              <div className="flex items-center gap-1 text-[10px] font-mono font-bold uppercase tracking-wider text-arcade-amber">
                <Sparkles size={11} />
                <span>{t('subtitle')}</span>
              </div>
              <h1 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight uppercase italic leading-none text-fg-base">
                {t('appName')}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => { sound.playPop(); setIsAchievementsOpen(true); }}
            className="hidden md:flex px-3 py-1.5 rounded-xl border-2 border-card-border bg-panel-subtle hover:border-arcade-amber text-xs font-mono font-bold items-center gap-1.5 transition-all cursor-pointer"
          >
            <Trophy size={14} className="text-arcade-amber" />
            <span>{t('trophiesBtn')} ({unlockedAchievementsCount}/{achievements.length})</span>
          </button>
        </div>

        {/* Responsive Grid: Stacked Compact Mobile / 2-Column Desktop */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-7 items-start">
          {/* Left Column: Player Setup & Career Card */}
          <div className="md:col-span-5 space-y-3">
            {/* Nickname Input */}
            <div>
              <label className="block text-[10px] font-mono font-bold uppercase tracking-wider opacity-70 mb-1">
                {t('yourNickname')}
              </label>
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder={t('nicknamePlaceholder')}
                maxLength={24}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-fg-base font-mono text-sm sm:text-base focus:outline-none focus:border-arcade-amber bg-panel text-fg-base transition-colors"
              />
            </div>

            {/* Avatar & Theme Customizer */}
            <div className="space-y-2.5">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider opacity-70 mb-1">
                  {t('chooseAvatar')}
                </label>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 select-none">
                  {AVATARS.map((av) => (
                    <button
                      key={av}
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        setPlayerAvatar(av);
                      }}
                      className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl border-2 text-base sm:text-lg flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                        playerAvatar === av
                          ? 'border-arcade-amber bg-arcade-amber/20 scale-105 shadow-sm'
                          : 'border-card-border bg-panel hover:border-fg-base'
                      }`}
                    >
                      {av}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider opacity-70 flex items-center gap-1 shrink-0">
                  <Palette size={12} className="text-arcade-amber" /> {t('themeLabel')}
                </span>
                <div className="flex items-center gap-1 flex-wrap justify-end">
                  {THEMES.map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        setBoardTheme(th.id);
                      }}
                      className={`px-2 py-0.5 rounded-lg border-2 font-mono text-[10px] font-black uppercase flex items-center gap-1 transition-all cursor-pointer ${
                        boardTheme === th.id
                          ? 'border-fg-base bg-fg-base text-bg-base scale-105'
                          : 'border-card-border bg-panel hover:border-fg-base'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${th.dot}`} />
                      <span>{th.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Mini Board Preview (Desktop Only to keep Mobile clean) */}
              <div className="hidden md:flex p-2.5 rounded-xl bg-panel-subtle border border-card-border/70 items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[10px] font-mono font-bold uppercase opacity-60">{t('boardStylePreview')}</div>
                  <div className="text-xs font-black uppercase text-fg-base mt-0.5">
                    {THEMES.find(th => th.id === boardTheme)?.name} Grid
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1 shrink-0">
                  {[7, 14, 21].map((n, idx) => (
                    <div
                      key={n}
                      className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center font-black font-mono text-[10px] transition-all ${
                        idx === 0
                          ? 'bg-panel border-card-border text-fg-base/60'
                          : idx === 1
                          ? `${THEME_ACCENTS[boardTheme]?.bg || 'bg-amber-500/15'} ${THEME_ACCENTS[boardTheme]?.border || 'border-amber-400'} ring-1 ${THEME_ACCENTS[boardTheme]?.ring || 'ring-amber-400'} animate-pulse`
                          : 'bg-panel border-fg-base text-fg-base'
                      }`}
                    >
                      {n}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Compact Stats & XP Bar */}
            <div className="p-2.5 sm:p-3 rounded-xl bg-panel-subtle border border-card-border font-mono text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 sm:gap-3 text-center">
                  <div>
                    <span className="text-[9px] opacity-60 block uppercase font-bold">{t('recordLabel')}</span>
                    <span className="font-black text-arcade-amber">{stats.matchesWon}W/{stats.matchesPlayed}M</span>
                  </div>
                  <div className="h-5 w-px bg-card-border/60" />
                  <div>
                    <span className="text-[9px] opacity-60 block uppercase font-bold">{t('streakLabel')}</span>
                    <span className="font-black text-emerald-500">{stats.currentStreak}🔥</span>
                  </div>
                  <div className="h-5 w-px bg-card-border/60" />
                  <div>
                    <span className="text-[9px] opacity-60 block uppercase font-bold">Daily</span>
                    <span className="font-black text-sky-500">{stats.dailyStreak || 0}d</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => { sound.playPop(); setIsAchievementsOpen(true); }}
                  className="md:hidden px-2 py-1 rounded-lg border border-card-border bg-panel hover:border-arcade-amber text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer shrink-0"
                >
                  <Trophy size={12} className="text-arcade-amber" />
                  <span>{unlockedAchievementsCount}/{achievements.length}</span>
                </button>
              </div>

              <div className="pt-1.5 border-t border-card-border/60">
                <div className="flex items-center justify-between text-[10px] mb-1">
                  <span className="font-black uppercase text-fg-base flex items-center gap-1">
                    <span>{levelInfo.badge}</span>
                    <span>Lv.{levelInfo.level} {levelInfo.tier}</span>
                  </span>
                  <span className="opacity-70">{levelInfo.xp}/{levelInfo.nextLevelXp} XP</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-card-border/60 overflow-hidden">
                  <div
                    className="h-full bg-arcade-amber rounded-full transition-all duration-500"
                    style={{ width: `${levelInfo.progressPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Mode Cards & Install */}
          <div className="md:col-span-7 space-y-3">
            <div className="hidden md:block text-[10px] font-mono font-bold uppercase tracking-wider opacity-70">
              {t('chooseModePrompt')}
            </div>

            {/* Web-Only PWA Install Banner */}
            {installPrompt && !isInstallDismissed && (
              <div className="p-2.5 rounded-xl bg-gradient-to-r from-arcade-amber/15 to-arcade-purple/15 border-2 border-arcade-amber flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Download size={16} className="text-arcade-amber shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-black uppercase text-fg-base leading-tight">{t('installAppTitle')}</div>
                    <div className="text-[10px] font-mono opacity-70 truncate">{t('installAppSub')}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleInstallClick}
                    className="px-2.5 py-1 bg-arcade-amber text-black font-black uppercase text-[11px] rounded-lg arcade-shadow-sm cursor-pointer"
                  >
                    {t('installBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsInstallDismissed(true)}
                    className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 opacity-60 hover:opacity-100 cursor-pointer"
                    aria-label="Dismiss"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            )}

            {/* ONLINE GAME OPTION */}
            <button
              type="button"
              onClick={() => handleSelectMode('online')}
              className="w-full p-3.5 md:p-5 rounded-xl border-2 border-fg-base bg-panel hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.99] arcade-shadow transition-all text-left flex items-center gap-3.5 group cursor-pointer"
            >
              <div className="w-10 h-10 md:w-12 md:h-12 rounded-lg bg-arcade-amber text-black border-2 border-fg-base flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Globe size={20} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-black uppercase tracking-tight text-base md:text-lg text-fg-base">
                    {t('onlineGame')}
                  </h3>
                  <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shrink-0">
                    {t('globalCloud')}
                  </span>
                </div>
                <p className="text-xs font-mono text-fg-base opacity-75 mt-0.5 truncate">
                  {t('onlineDesc')}
                </p>
              </div>
            </button>

            {/* LOCAL GAME OPTION */}
            <button
              type="button"
              onClick={() => handleSelectMode('local')}
              className="w-full p-3.5 md:p-5 rounded-xl border-2 border-fg-base bg-panel hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.99] arcade-shadow transition-all text-left flex items-center gap-3.5 group cursor-pointer"
            >
              <div className="w-10 h-10 md:w-12 md:h-12 rounded-lg bg-arcade-purple text-white border-2 border-fg-base flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Wifi size={20} className="text-arcade-amber" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-black uppercase tracking-tight text-base md:text-lg text-fg-base">
                    {t('localHotspot')}
                  </h3>
                  <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-arcade-amber/15 text-arcade-amber border border-arcade-amber/40 shrink-0">
                    {t('offlineReady')}
                  </span>
                </div>
                <p className="text-xs font-mono text-fg-base opacity-75 mt-0.5 truncate">
                  {t('localDesc')}
                </p>
                {!isNative && typeof window !== 'undefined' && window.location.protocol === 'https:' && (
                  <span className="block mt-1 text-[10px] text-arcade-amber font-semibold">
                    APK or local HTTP URL required
                  </span>
                )}
              </div>
            </button>

            {/* Compact Feature Badges */}
            <div className="pt-2.5 border-t border-card-border flex items-center justify-around text-[11px] font-mono opacity-70 text-center">
              <span className="flex items-center gap-1">
                <Gamepad2 size={12} /> {t('playersCountBadge')}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Smartphone size={12} /> {t('hotspotSupportBadge')}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <ShieldCheck size={12} /> {t('authoritativeBadge')}
              </span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Achievements Trophy Case Modal */}
      <AnimatePresence>
        {isAchievementsOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsAchievementsOpen(false)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 select-none"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-panel border-3 border-fg-base rounded-2xl p-5 arcade-shadow-lg flex flex-col max-h-[85vh]"
            >
              <div className="flex items-center justify-between pb-3 mb-3 border-b-2 border-card-border">
                <div className="flex items-center gap-2 text-sm font-black uppercase italic tracking-wider">
                  <Trophy size={18} className="text-arcade-amber" />
                  <span>{t('trophyCase')} ({unlockedAchievementsCount}/{achievements.length})</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAchievementsOpen(false)}
                  className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-2.5 overflow-y-auto flex-1 pr-1">
                {achievements.map((a) => {
                  const isUnlocked = Boolean(a.unlockedAt);
                  return (
                    <div
                      key={a.id}
                      className={`p-3 rounded-xl border-2 flex items-center gap-3 transition-all ${
                        isUnlocked
                          ? 'border-arcade-amber bg-arcade-amber/10'
                          : 'border-card-border bg-panel-subtle opacity-50'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-xl bg-panel border-2 border-fg-base flex items-center justify-center text-xl shrink-0 arcade-shadow-sm">
                        {isUnlocked ? a.icon : '🔒'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-black uppercase truncate">{a.title}</h4>
                          {isUnlocked && <Check size={14} className="text-emerald-500 shrink-0" />}
                        </div>
                        <p className="text-[11px] font-mono opacity-70 leading-snug">{a.description}</p>
                        {!isUnlocked && (() => {
                          const prog = achievementManager.getProgress(a.id, stats);
                          if (!prog) return null;
                          const pct = Math.min(100, Math.round((prog.current / prog.max) * 100));
                          return (
                            <div className="mt-1.5">
                              <div className="flex items-center justify-between text-[10px] font-mono opacity-60 mb-0.5">
                                <span>Progress</span>
                                <span>{prog.label}</span>
                              </div>
                              <div className="w-full bg-card-border/60 h-1.5 rounded-full overflow-hidden">
                                <div 
                                  className="bg-arcade-amber h-full rounded-full transition-all duration-500" 
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer Tagline with Crawl-Friendly Guide & Privacy Links */}
      <div className="mt-5 flex flex-col items-center gap-2 text-center">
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
