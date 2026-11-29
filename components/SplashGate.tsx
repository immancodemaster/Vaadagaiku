'use client';

import { useEffect, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Lang } from '@/lib/translations';

type Phase = 'splash' | 'language' | 'done';

const SPLASH_MS = 1600;
const SESSION_KEY = 'vaadagaiku_splash_seen';

/**
 * App opening: full orange screen with the "வா" logo for ~1.5 s (once per visit),
 * then — only the very first time — ask Tamil or English.
 */
export default function SplashGate() {
  const { setLang } = useLanguage();
  const [phase, setPhase] = useState<Phase>('splash');
  const [fading, setFading] = useState(false);

  useEffect(() => {
    let hasLang = false;
    let seen = false;
    try {
      const l = localStorage.getItem('lang');
      hasLang = l === 'en' || l === 'ta';
      seen = sessionStorage.getItem(SESSION_KEY) === '1';
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch { /* storage blocked */ }

    if (seen && hasLang) { setPhase('done'); return; }
    const t = setTimeout(() => {
      if (hasLang) {
        setFading(true);
        setTimeout(() => setPhase('done'), 300);
      } else {
        setPhase('language');
      }
    }, SPLASH_MS);
    return () => clearTimeout(t);
  }, []);

  const choose = (l: Lang) => {
    setLang(l);
    setFading(true);
    setTimeout(() => setPhase('done'), 300);
  };

  if (phase === 'done') return null;

  return (
    <div
      className="fixed inset-0 z-[200] bg-orange-500 flex flex-col items-center justify-center px-6 transition-opacity duration-300"
      style={{ opacity: fading ? 0 : 1 }}
      role={phase === 'language' ? 'dialog' : undefined}
      aria-modal={phase === 'language' ? true : undefined}
    >
      <div className="flex flex-col items-center splash-pop">
        <div
          className={`rounded-full bg-white/15 border-4 border-white/80 flex items-center justify-center transition-all duration-500 ${
            phase === 'language' ? 'w-24 h-24' : 'w-40 h-40'
          }`}
        >
          <span className={`text-white font-extrabold leading-none transition-all duration-500 ${phase === 'language' ? 'text-5xl' : 'text-8xl'}`}>
            வா
          </span>
        </div>
        <div className="text-white font-bold text-2xl mt-4 tracking-wide">வாடகைக்கு</div>
        <div className="text-orange-100 text-sm mt-1">Vaadagaiku</div>
      </div>

      {phase === 'language' && (
        <div className="w-full max-w-xs mt-10 splash-pop">
          <p className="text-white text-center font-semibold text-lg">மொழியைத் தேர்ந்தெடுக்கவும்</p>
          <p className="text-orange-100 text-center text-sm mb-5">Choose your language</p>
          <button
            onClick={() => choose('ta')}
            className="w-full bg-white text-orange-600 font-extrabold text-2xl rounded-2xl py-4 mb-3 shadow-lg active:scale-95 transition-transform"
          >
            தமிழ்
          </button>
          <button
            onClick={() => choose('en')}
            className="w-full bg-orange-600 border-2 border-white text-white font-bold text-xl rounded-2xl py-4 active:scale-95 transition-transform"
          >
            English
          </button>
          <p className="text-orange-100 text-center text-xs mt-4">பின்னர் மாற்றலாம் · You can change it later</p>
        </div>
      )}
    </div>
  );
}
