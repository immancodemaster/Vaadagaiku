'use client';

import { useEffect, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Lang } from '@/lib/translations';
import { Kavivanar } from 'next/font/google';

// Hand-written Tamil + Latin letters, like a marker on a paper TO LET board.
const hand = Kavivanar({ subsets: ['tamil', 'latin'], weight: '400', display: 'block' });

type Phase = 'splash' | 'language' | 'done';

const SPLASH_MS = 2000;
const FADE_MS = 300;
const SESSION_KEY = 'vaadagaiku_splash_seen';

/**
 * App opening:
 *  1. Full brand-blue splash with the roof + "வா" logo (~1.5 s, once per visit). It fades out completely.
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
        className="fixed inset-0 z-[200] bg-brand-500 flex flex-col items-center justify-center transition-opacity duration-300"
        style={{ opacity: fading ? 0 : 1 }}
      >
        <div className="flex flex-col items-center splash-pop">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-mark.svg" alt="வாடகைக்கு" className="w-32 h-32" />
          <div className="text-white font-bold text-2xl mt-1 tracking-wide">வாடகைக்கு</div>
          <div className="text-brand-100 text-sm mt-0.5">Vaadagaiku</div>
        </div>

        {/* The TO LET board people hang on gates across Tamil Nadu */}
        <div className="mt-8 w-64 flex flex-col items-center" aria-hidden="true">
          {/* gate rod */}
          <div className="w-full h-2.5 rounded-full bg-gradient-to-b from-stone-600 to-stone-800 shadow" />
          <div className="board-swing flex flex-col items-center">
            {/* string tied to the rod */}
            <svg width="96" height="34" viewBox="0 0 96 34" className="-mt-0.5">
              <path d="M48 2 L14 32 M48 2 L82 32" stroke="#e7e2d4" strokeWidth="1.6" fill="none" />
              <circle cx="48" cy="3" r="3" fill="#57534e" />
            </svg>
            <div
              className="relative -mt-1.5 bg-[#fbf8ef] rounded-[3px] px-7 pt-4 pb-3 shadow-lg text-center"
              style={{ transform: 'rotate(-2deg)', boxShadow: '0 8px 18px rgba(0,0,0,0.25)' }}
            >
              <span className="absolute left-3 top-1.5 w-2 h-2 rounded-full bg-stone-400" />
              <span className="absolute right-3 top-1.5 w-2 h-2 rounded-full bg-stone-400" />
              <div className={`${hand.className} text-[44px] leading-none text-[#1e2a4a] tracking-wider`}>TO LET</div>
              <div className={`${hand.className} text-xl leading-tight text-[#b42318] mt-1`}>வாடகைக்கு விடப்படும்</div>
            </div>
          </div>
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
          className="w-full bg-brand-500 hover:bg-brand-600 text-white font-extrabold text-2xl rounded-2xl py-4 mb-3 shadow-sm active:scale-95 transition-transform"
        >
          தமிழ்
        </button>
        <button
          onClick={() => choose('en')}
          className="w-full bg-white border-2 border-brand-500 text-brand-600 font-bold text-xl rounded-2xl py-4 active:scale-95 transition-transform"
        >
          English
        </button>
        <p className="text-gray-400 text-center text-xs mt-6">பின்னர் மாற்றலாம் · You can change it later</p>
      </div>
    </div>
  );
}
