import React, { useState } from 'react';
import { ShieldCheck, ArrowLeft, Trash2, Mail, AlertTriangle, Check } from 'lucide-react';
import { fastCache } from '../utils/cache';
import { sound } from '../utils/sound';
import toast from 'react-hot-toast';

interface PrivacyPageProps {
  onBack: () => void;
}

export const PrivacyPage: React.FC<PrivacyPageProps> = ({ onBack }) => {
  const [confirmReset, setConfirmReset] = useState(false);

  const handleReset = () => {
    sound.playPop();
    try {
      fastCache.clear();
      localStorage.clear();
      toast.success('All local player stats, trophies, and preferences cleared.');
      setConfirmReset(false);
      setTimeout(() => {
        window.location.href = '/';
      }, 500);
    } catch {
      toast.error('Could not clear local data.');
    }
  };

  return (
    <div className="min-h-[100dvh] bg-bg-base text-fg-base p-4 sm:p-8 font-sans">
      <div className="max-w-2xl mx-auto bg-panel border-3 border-fg-base rounded-2xl p-5 sm:p-8 arcade-shadow-lg">
        <div className="flex items-center justify-between gap-3 pb-4 mb-5 border-b-2 border-card-border">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-arcade-amber text-black border-2 border-fg-base flex items-center justify-center shrink-0">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black uppercase italic leading-none">
                Privacy Policy &amp; Fair Play
              </h1>
              <p className="text-xs font-mono opacity-60 mt-1">Bingo Royale • Last Updated Dec 2026</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.playPop();
              onBack();
            }}
            className="px-3 py-2 rounded-xl border-2 border-fg-base bg-panel-subtle hover:bg-black/5 dark:hover:bg-white/10 font-mono font-bold text-xs uppercase flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Back</span>
          </button>
        </div>

        <div className="space-y-5 text-sm leading-relaxed">
          <div className="p-3.5 rounded-xl bg-amber-500/15 border-2 border-amber-500">
            <div className="font-black uppercase text-xs text-arcade-amber flex items-center gap-1.5 mb-1">
              <Check size={14} /> Entertainment Only (Zero Gambling)
            </div>
            <p className="text-xs sm:text-sm opacity-90">
              Bingo Royale ek casual social board game hai sirf entertainment aur fun ke liye. Isme{' '}
              <strong>koi real-money gambling, betting, cash deposit, ya cash prize nahi hai</strong>.
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="font-black uppercase text-base text-arcade-amber">
              1. Kya Data Collect Hota Hai? (Data We Process)
            </h2>
            <ul className="list-disc list-inside space-y-1.5 opacity-90">
              <li>
                <strong>Player Name &amp; Avatar:</strong> Aapka chosen nickname aur avatar icon aapke device ke local storage me save hota hai aur active game room me baaki players ko dikhta hai.
              </li>
              <li>
                <strong>Room Activity:</strong> Online multiplayer ke dauran room codes, board moves, turn status, aur match chat temporarily server memory (RAM) me process hote hain. Match khatam hone ya room close hone par yeh clear ho jaata hai.
              </li>
              <li>
                <strong>Privacy-Friendly Analytics (Web Online Only):</strong> Agar enabled ho, to basic anonymous web traffic stats (page views, device type) bina cookies ya personal tracking ke collect ho sakte hain. <em>Local/Hotspot offline mode me koi analytics load nahi hota.</em>
              </li>
              <li>
                <strong>No Personal Data (No PII):</strong> Hum aapka email, phone number, real location, contacts, ya payment info collect nahi karte.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-black uppercase text-base text-arcade-amber">
              2. Local Storage &amp; Data Deletion
            </h2>
            <p className="opacity-90">
              Aapke stats, streak, XP, aur unlocked trophies aapke khud ke browser/phone storage me rehte hain. Aap jab chahein ek click me saara local data delete kar sakte hain:
            </p>
            {confirmReset ? (
              <div className="p-3 rounded-xl bg-red-500/10 border-2 border-red-500 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-black uppercase text-arcade-crimson">
                  <AlertTriangle size={14} /> Confirm Reset All Local Data?
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="flex-1 py-2 rounded-lg border border-fg-base text-xs font-bold uppercase cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="flex-1 py-2 rounded-lg bg-arcade-crimson text-white text-xs font-black uppercase cursor-pointer"
                  >
                    Delete Everything
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  sound.playPop();
                  setConfirmReset(true);
                }}
                className="px-4 py-2.5 rounded-xl border-2 border-card-border hover:border-arcade-crimson hover:text-arcade-crimson font-mono text-xs font-bold uppercase inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Trash2 size={14} />
                <span>Reset All Local Data</span>
              </button>
            )}
          </section>

          <section className="space-y-1.5 pt-2 border-t border-card-border">
            <h2 className="font-black uppercase text-base text-arcade-amber">
              3. Contact &amp; Support
            </h2>
            <p className="opacity-90 flex items-center gap-2 font-mono text-xs sm:text-sm">
              <Mail size={15} className="text-arcade-amber shrink-0" />
              <span>Email: contact@REPLACE_WITH_YOUR_DOMAIN.com</span>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
