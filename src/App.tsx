import React, { useState, useEffect, lazy, Suspense } from 'react';
import { GameProvider, useGame } from './contexts/GameContext';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import { Moon, Sun, Volume2, VolumeX, Server, X, AlertTriangle, Loader2 } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { sound } from './utils/sound';
import { initMobileApp, setBackHandler, isNative } from './utils/mobile';
import { updatePageSeo } from './utils/seo';
import { initOptionalAnalytics, initOptionalSentry } from './utils/telemetry';

const AuthPage = lazy(() => import('./pages/AuthPage').then(m => ({ default: m.AuthPage })));
const LobbyPage = lazy(() => import('./pages/LobbyPage').then(m => ({ default: m.LobbyPage })));
const GamePage = lazy(() => import('./pages/GamePage').then(m => ({ default: m.GamePage })));
const ModeSelectionPage = lazy(() => import('./pages/ModeSelectionPage').then(m => ({ default: m.ModeSelectionPage })));
const LocalLobbyPage = lazy(() => import('./pages/LocalLobbyPage').then(m => ({ default: m.LocalLobbyPage })));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage').then(m => ({ default: m.PrivacyPage })));

function PageLoadingFallback() {
  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-bg-base text-fg-base p-6 select-none">
      <div className="w-12 h-12 rounded-xl bg-arcade-amber border-2 border-fg-base arcade-shadow flex items-center justify-center mb-3 animate-bounce">
        <Loader2 className="w-6 h-6 text-black animate-spin" />
      </div>
      <p className="font-mono text-xs font-bold uppercase tracking-wider text-arcade-amber">
        Loading Arena...
      </p>
    </div>
  );
}

export function QuickControls() {
  const { isDark, toggleTheme } = useTheme();
  const { lang, toggleLang } = useLanguage();
  const { serverUrl, setCustomServerUrl, connectionStatus, gameState } = useGame();
  const [isMuted, setIsMuted] = useState(() => sound.getMuted());
  const [showSettings, setShowSettings] = useState(false);
  const [inputUrl, setInputUrl] = useState(serverUrl);

  const handleToggleSound = () => {
    const next = sound.toggleMute();
    setIsMuted(next);
  };

  const handleSaveServer = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputUrl.trim()) {
      setCustomServerUrl(inputUrl.trim());
      setShowSettings(false);
      toast.success('Server URL saved. Reconnecting...');
    }
  };

  const isDev = import.meta.env.DEV || (typeof window !== 'undefined' && window.sessionStorage.getItem('br_dev_mode') === 'true');

  // In active Lobby and Game screens, controls are integrated cleanly inside their own headers to avoid any overlapping
  if (gameState) return null;

  return (
    <>
      <div className="fixed top-[max(0.75rem,env(safe-area-inset-top))] right-[max(0.75rem,env(safe-area-inset-right))] sm:top-4 sm:right-4 z-50 flex items-center gap-1.5 sm:gap-2">
        {/* Server status & settings toggle (restricted to DEV/debug mode) */}
        {isDev && (
          <button
            onClick={() => {
              setInputUrl(serverUrl);
              setShowSettings(true);
            }}
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-panel border-2 border-fg-base flex items-center justify-center arcade-shadow-sm hover:scale-105 active:scale-95 transition-all ${
              connectionStatus === 'connected' ? 'text-arcade-emerald' : 'text-arcade-amber animate-pulse'
            }`}
            title="Dev Server Settings"
            aria-label="Dev Server Settings"
          >
            <Server size={17} />
          </button>
        )}

        <button
          onClick={() => {
            sound.playPop();
            toggleLang();
          }}
          className="h-9 sm:h-10 px-2.5 rounded-lg bg-panel border-2 border-fg-base flex items-center justify-center arcade-shadow-sm hover:scale-105 active:scale-95 transition-all font-mono font-black text-xs text-fg-base cursor-pointer"
          title={lang === 'en' ? 'Switch to Hindi (हिंदी)' : 'Switch to English'}
          aria-label="Toggle Language"
        >
          {lang === 'en' ? 'हिं' : 'EN'}
        </button>

        <button
          onClick={handleToggleSound}
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-panel border-2 border-fg-base flex items-center justify-center arcade-shadow-sm hover:scale-105 active:scale-95 transition-all"
          title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
          aria-label="Toggle Sound"
        >
          {isMuted ? (
            <VolumeX size={17} className="text-fg-base opacity-60" />
          ) : (
            <Volume2 size={17} className="text-arcade-amber font-bold" />
          )}
        </button>

        <button
          onClick={toggleTheme}
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-panel border-2 border-fg-base flex items-center justify-center arcade-shadow-sm hover:scale-105 active:scale-95 transition-all"
          title="Toggle Theme"
          aria-label="Toggle Theme"
        >
          {isDark ? (
            <Sun size={17} className="text-arcade-amber" />
          ) : (
            <Moon size={17} className="text-fg-base" />
          )}
        </button>
      </div>

      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-panel border-4 border-fg-base arcade-shadow-lg p-5 rounded-none relative">
            <button
              onClick={() => setShowSettings(false)}
              className="absolute top-3 right-3 text-fg-base hover:text-arcade-crimson"
            >
              <X size={20} />
            </button>

            <h3 className="text-lg font-black uppercase tracking-tight text-fg-base mb-1 flex items-center gap-2">
              <Server size={18} className="text-arcade-amber" /> Server Connection
            </h3>
            <p className="text-xs font-mono opacity-80 mb-4">
              {isNative ? 'Android Mobile Client' : 'Web Browser Client'}
            </p>

            <form onSubmit={handleSaveServer} className="space-y-3">
              <div>
                <label className="block text-xs font-bold font-mono uppercase mb-1">Backend URL</label>
                <input
                  type="url"
                  value={inputUrl}
                  onChange={(e) => setInputUrl(e.target.value)}
                  placeholder="https://bingo-royale.onrender.com"
                  required
                  className="w-full px-3 py-2 text-xs font-mono bg-panel-subtle border-2 border-fg-base focus:outline-none focus:border-arcade-amber"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2 bg-arcade-amber text-black font-black uppercase text-xs border-2 border-fg-base arcade-shadow-sm hover:brightness-105 active:scale-95"
                >
                  Save & Connect
                </button>
                <button
                  type="button"
                  onClick={() => setShowSettings(false)}
                  className="py-2 px-3 bg-panel-subtle text-fg-base font-bold text-xs border-2 border-fg-base"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

function GameRouter() {
  const { gameState, leaveRoom, gameMode, setGameMode } = useGame();
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [isPrivacyRoute, setIsPrivacyRoute] = useState(
    () => typeof window !== 'undefined' && window.location.pathname === '/privacy'
  );

  useEffect(() => {
    const onPopState = () => {
      setIsPrivacyRoute(window.location.pathname === '/privacy');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Track active mode for telemetry safety & only load analytics in non-local mode
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('br_active_mode', gameMode || 'home');
    }
    if (gameMode === 'online') {
      initOptionalAnalytics(false);
    }
  }, [gameMode]);

  useEffect(() => {
    // Intercept Android hardware back button
    if (!gameState) {
      if (gameMode) {
        setBackHandler(() => {
          setGameMode(null);
          return true;
        });
      } else {
        setBackHandler(null);
      }
      return;
    }

    setBackHandler(() => {
      // If modal already open, back button cancels the modal
      if (showLeaveConfirm) {
        setShowLeaveConfirm(false);
        return true;
      }
      // Open the in-app confirmation modal
      setShowLeaveConfirm(true);
      return true;
    });

    return () => {
      setBackHandler(null);
    };
  }, [gameState, showLeaveConfirm, gameMode]);

  const handleConfirmLeave = () => {
    setShowLeaveConfirm(false);
    leaveRoom();
  };

  const isPlaying = gameState && gameState.status !== 'waiting';

  useEffect(() => {
    if (isPrivacyRoute) {
      updatePageSeo('privacy');
    } else if (!gameState) {
      if (gameMode === 'online') updatePageSeo('online-auth');
      else if (gameMode === 'local') updatePageSeo('local-lobby');
      else updatePageSeo('home');
    } else if (gameState.status === 'waiting') {
      updatePageSeo('room-lobby', gameState.roomId);
    } else {
      updatePageSeo('match', gameState.roomId);
    }
  }, [isPrivacyRoute, gameMode, gameState?.status, gameState?.roomId]);

  if (isPrivacyRoute && !gameState) {
    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <PrivacyPage
          onBack={() => {
            if (window.history.length > 1) {
              window.history.pushState({}, '', '/');
            }
            setIsPrivacyRoute(false);
          }}
        />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<PageLoadingFallback />}>
      {!gameMode && <ModeSelectionPage />}
      {gameMode === 'online' && !gameState && <AuthPage />}
      {gameMode === 'local' && !gameState && <LocalLobbyPage />}
      {gameState?.status === 'waiting' && <LobbyPage />}
      {gameState && gameState.status !== 'waiting' && <GamePage />}

      {/* Android Back-button Leave Confirmation Modal */}
      {showLeaveConfirm && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-panel border-4 border-fg-base arcade-shadow-lg p-5 rounded-none relative">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 bg-arcade-crimson text-white border-2 border-fg-base">
                <AlertTriangle size={22} />
              </div>
              <div>
                <h3 className="text-lg font-black uppercase tracking-tight text-fg-base">
                  {isPlaying ? 'Leave Game?' : 'Leave Lobby?'}
                </h3>
                <p className="text-xs font-mono opacity-80">
                  {isPlaying
                    ? 'Leaving an active match will forfeit your current round!'
                    : 'Are you sure you want to exit to the home screen?'}
                </p>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={handleConfirmLeave}
                className="flex-1 py-2.5 bg-arcade-crimson text-white font-black uppercase text-xs border-2 border-fg-base arcade-shadow-sm hover:brightness-105 active:scale-95"
              >
                Yes, Leave
              </button>
              <button
                onClick={() => setShowLeaveConfirm(false)}
                className="flex-1 py-2.5 bg-panel-subtle text-fg-base font-black uppercase text-xs border-2 border-fg-base hover:bg-fg-base hover:text-bg-base active:scale-95"
              >
                Stay
              </button>
            </div>
          </div>
        </div>
      )}
    </Suspense>
  );
}

function ConnectionStatusBar() {
  const { connectionStatus, gameMode } = useGame();
  if (connectionStatus === 'connected' || !gameMode) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] px-4 bg-arcade-amber text-black border-t-2 border-fg-base font-mono text-xs text-center font-bold uppercase flex items-center justify-center gap-2 shadow-lg backdrop-blur-md">
      <div className="w-2 h-2 rounded-full bg-arcade-crimson animate-ping" />
      {connectionStatus === 'reconnecting' ? 'Network interrupted. Reconnecting...' : 'Connecting to game...'}
    </div>
  );
}

function BackendMissingBanner() {
  const { isBackendMissing, gameMode } = useGame();
  if (!isBackendMissing || gameMode !== 'online') return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-50 py-2 px-4 bg-arcade-crimson text-white font-mono text-xs text-center font-bold uppercase shadow-lg">
      ⚠️ Missing VITE_SERVER_URL in production! Set VITE_SERVER_URL in your Vercel environment variables pointing to your Render backend.
    </div>
  );
}

export default function App() {
  useEffect(() => {
    initMobileApp();
    initOptionalSentry();
    // Silent health ping to wake up cloud backend early if asleep on free-tier
    const targetUrl = import.meta.env.VITE_SERVER_URL || 'https://bingo-royale.onrender.com';
    if (typeof targetUrl === 'string' && !targetUrl.includes('localhost')) {
      fetch(`${targetUrl}/health`, { mode: 'no-cors' }).catch(() => {});
    }
  }, []);

  return (
    <ThemeProvider>
      <LanguageProvider>
        <GameProvider>
          <BackendMissingBanner />
          <QuickControls />
          <ConnectionStatusBar />
          <Toaster 
            position="top-center"
            toastOptions={{
              duration: 3500,
              style: {
                background: 'var(--panel-bg)',
                color: 'var(--fg-color)',
                border: '2px solid var(--fg-color)',
                boxShadow: '4px 4px 0px 0px rgba(var(--shadow-color),1)',
                fontWeight: 700,
                fontSize: '13px',
                fontFamily: 'var(--font-sans)',
              },
            }}
          />
          <GameRouter />
        </GameProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
