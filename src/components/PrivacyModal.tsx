import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ShieldCheck, X, Trash2, ExternalLink, AlertTriangle, Check } from 'lucide-react';
import { sound } from '../utils/sound';
import { fastCache } from '../utils/cache';
import toast from 'react-hot-toast';

interface PrivacyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PrivacyModal: React.FC<PrivacyModalProps> = ({ isOpen, onClose }) => {
  const [showConfirmReset, setShowConfirmReset] = useState(false);

  const handleResetData = () => {
    sound.playPop();
    try {
      fastCache.clear();
      try {
        localStorage.clear();
      } catch {
        // Ignore
      }
      toast.success('All local game data, trophies, and preferences have been cleared.', {
        id: 'reset-data-success',
        duration: 3500
      });
      setShowConfirmReset(false);
      onClose();
      // Reload to apply reset state cleanly
      setTimeout(() => {
        window.location.reload();
      }, 600);
    } catch {
      toast.error('Failed to clear data');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 select-none"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-panel border-3 border-fg-base rounded-2xl p-5 sm:p-6 arcade-shadow-lg flex flex-col max-h-[90vh] text-fg-base font-sans"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 mb-3 border-b-2 border-card-border">
              <div className="flex items-center gap-2 text-sm sm:text-base font-black uppercase italic tracking-wider">
                <ShieldCheck size={20} className="text-arcade-amber" />
                <span>Privacy & Fair Play</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer text-fg-base"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="space-y-3.5 overflow-y-auto flex-1 pr-1 text-xs leading-relaxed">
              {/* Entertainment Only Highlight Badge (Critical for Google Play) */}
              <div className="p-3 rounded-xl bg-amber-500/15 border-2 border-amber-500 text-fg-base">
                <div className="font-black uppercase tracking-wide flex items-center gap-1.5 text-arcade-amber mb-1">
                  <Check size={14} /> Entertainment & Amusement Only
                </div>
                <p className="opacity-90 leading-normal">
                  Bingo Royale is a casual social multiplayer board game. It contains <strong>NO real-money gambling</strong>, NO cash betting, NO deposits, and NO monetary or physical payouts.
                </p>
              </div>

              {/* Data Safety Summary */}
              <div className="space-y-2">
                <h4 className="font-black uppercase tracking-wider text-[11px] opacity-70">
                  Data Protection & Privacy
                </h4>
                <ul className="space-y-1.5 opacity-80 list-disc list-inside">
                  <li><strong>Zero Tracking:</strong> We do NOT collect or sell your real name, email, phone number, location, or device identifiers.</li>
                  <li><strong>Local Storage:</strong> Your custom avatar, nickname, career stats, and trophies remain strictly on your local device.</li>
                  <li><strong>Ephemeral Multiplayer:</strong> Room codes and board states exist only in temporary server memory while playing.</li>
                </ul>
              </div>

              {/* User Data Deletion Section (Google Play Compliance) */}
              <div className="pt-2 border-t border-card-border/60">
                <h4 className="font-black uppercase tracking-wider text-[11px] opacity-70 mb-1.5">
                  Your Data Rights & Deletion
                </h4>
                <p className="opacity-80 mb-2.5">
                  You have full control over your stored game data. You can delete all local records, achievements, and stats at any time.
                </p>

                {showConfirmReset ? (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500 flex flex-col gap-2">
                    <div className="flex items-center gap-1.5 text-arcade-crimson font-black uppercase text-[11px]">
                      <AlertTriangle size={14} /> Confirm Permanent Deletion?
                    </div>
                    <p className="text-[11px] opacity-80">
                      This will reset your match stats, streak, and trophies back to zero.
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setShowConfirmReset(false)}
                        className="flex-1 py-1.5 px-2 rounded-lg border border-fg-base font-bold uppercase text-[10px] hover:bg-black/5"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleResetData}
                        className="flex-1 py-1.5 px-2 rounded-lg bg-arcade-crimson text-white font-black uppercase text-[10px] hover:opacity-90"
                      >
                        Yes, Delete All Data
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      setShowConfirmReset(true);
                    }}
                    className="w-full py-2 px-3 rounded-xl border border-card-border hover:border-arcade-crimson hover:text-arcade-crimson bg-panel-subtle font-mono text-[11px] font-bold uppercase flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Trash2 size={13} />
                    <span>Reset All Local Data</span>
                  </button>
                )}
              </div>

              {/* External Full Policy Link */}
              <div className="pt-2 border-t border-card-border/60 text-center">
                <a
                  href="/privacy.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-arcade-amber hover:underline"
                >
                  <span>Read Full Web Privacy Policy</span>
                  <ExternalLink size={11} />
                </a>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

