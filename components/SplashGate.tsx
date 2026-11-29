'use client';

import { useEffect, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Lang } from '@/lib/translations';

type Phase = 'splash' | 'language' | 'done';

const SPLASH_MS = 1600;
const FADE_MS = 300;
const SESSION_KEY = 'vaadagaiku_splash_seen';

/**
 * App opening:
 *  1. Full orange splash with the roof + "வா" logo (~1.5 s, once per visit). It fades out completely.
 *  2. Only on the very first visit, a separate screen then asks தமிழ் or English.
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
    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => {
      setFading(true);
      timers.push(setTimeout(() => {
        setFading(false);
        setPhase(hasLang ? 'done' : 'language');
      }, FADE_MS));
    }, SPLASH_MS));
    return () => timers.forEach(clearTimeout);
  }, []);

  const choose = (l: Lang) => {
    setLang(l);
    setFading(true);
    setTimeout(() => setPhase('done'), FADE_MS);
  };

  if (phase === 'done') return null;

  if (phase === 'splash') {
    return (
      <div
        className="fixed inset-0 z-[200] bg-orange-500 flex flex-col items-center justify-center transition-opacity duration-300"
        style={{ opacity: fading ? 0 : 1 }}
      >
        <div className="flex flex-col items-center splash-pop">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-mark.svg" alt="வாடகைக்கு" className="w-48 h-48" />
          <div className="text-white font-bold text-2xl mt-2 tracking-wide">வாடகைக்கு</div>
          <div className="text-orange-100 text-sm mt-1">Vaadagaiku</div>
        </div>
      </div>
    );
  }

  // Language screen: shown after the splash has gone, first visit only.
  return (
    <div
      className="fixed inset-0 z-[200] bg-white flex flex-col items-center justify-center px-6 transition-opacity duration-300"
      style={{ opacity: fading ? 0 : 1 }}
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xs flex flex-col items-center splash-pop">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="" className="w-20 h-20 mb-6" />
        <p className="text-gray-900 text-center font-bold text-xl">மொழியைத் தேர்ந்தெடுக்கவும்</p>
        <p className="text-gray-500 text-center mb-8">Choose your language</p>
        <button
          onClick={() => choose('ta')}
          className="w-full bg-orange-500 hover:bg-orange-600 text-white font-extrabold text-2xl rounded-2xl py-4 mb-3 shadow-sm active:scale-95 transition-transform"
        >
          தமிழ்
        </button>
        <button
          onClick={() => choose('en')}
          className="w-full bg-white border-2 border-orange-500 text-orange-600 font-bold text-xl rounded-2xl py-4 active:scale-95 transition-transform"
        >
          English
        </button>
        <p className="text-gray-400 text-center text-xs mt-6">பின்னர் மாற்றலாம் · You can change it later</p>
      </div>
    </div>
  );
}
