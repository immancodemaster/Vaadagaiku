'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAppSettings } from '@/hooks/useAppSettings';

// Chrome's install prompt event; caught early (InstallPromptCatcher in the root layout) and kept here.
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
declare global {
  interface Window { __vgInstall?: InstallEvent | null; }
}

const DISMISS_KEY = 'vg_a2hs_dismissed';

/** Root layout: remembers Chrome's install prompt so the card can show it later. */
export function InstallPromptCatcher() {
  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); window.__vgInstall = e as InstallEvent; window.dispatchEvent(new Event('vg-install-ready')); };
    const onInstalled = () => { window.__vgInstall = null; };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);
  return null;
}

/**
 * After a tenant logs in: "Add Vaadagaiku to your home screen", so they can come back in one tap
 * (people from Facebook/Instagram ads otherwise have no easy way back).
 */
export default function AddToHomeCard() {
  const { firebaseUser, userProfile } = useAuth();
  const { t } = useLanguage();
  const { settings, loading: settingsLoading } = useAppSettings();
  const [show, setShow] = useState(false);
  const [canPrompt, setCanPrompt] = useState(false);
  const [env, setEnv] = useState<'inapp' | 'ios' | 'android' | 'other'>('other');

  useEffect(() => {
    if (settingsLoading || !firebaseUser || userProfile?.role !== 'tenant') return;
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
    if (standalone) return;
    try {
      const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
      // Admin sets the wait in days (settings/app.homeCardDays); 0 = show again on the next visit.
      if (at && Date.now() - at < settings.homeCardDays * 24 * 60 * 60 * 1000) return;
    } catch {}
    const ua = navigator.userAgent;
    setEnv(/Instagram|FBAN|FBAV|FB_IAB/i.test(ua) ? 'inapp' : /iPhone|iPad|iPod/i.test(ua) ? 'ios' : /Android/i.test(ua) ? 'android' : 'other');
    setCanPrompt(!!window.__vgInstall);
    const onReady = () => setCanPrompt(true);
    window.addEventListener('vg-install-ready', onReady);
    setShow(true);
    return () => window.removeEventListener('vg-install-ready', onReady);
  }, [firebaseUser, userProfile, settingsLoading, settings.homeCardDays]);

  if (!show) return null;

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch {}
    setShow(false);
  };

  const install = async () => {
    const ev = window.__vgInstall;
    if (!ev) return;
    await ev.prompt();
    const { outcome } = await ev.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
    window.__vgInstall = null;
    setCanPrompt(false);
    if (outcome === 'accepted') setShow(false);
  };

  return (
    <div className="mx-4 mt-3 bg-brand-50 border border-brand-200 rounded-2xl p-4 flex gap-3 items-start">
      <img src="/icon-192.png" alt="" className="w-10 h-10 rounded-xl shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-gray-900 text-sm">{t('a2hs_title')}</p>
        <p className="text-gray-600 text-xs mt-0.5">{t('a2hs_desc')}</p>
        {canPrompt ? (
          <button onClick={install} className="mt-2 px-4 py-2 rounded-xl bg-brand-500 text-white text-sm font-semibold">{t('a2hs_add')}</button>
        ) : env === 'inapp' ? (
          <>
            <p className="text-gray-600 text-xs mt-2">{t('a2hs_inapp')}</p>
            {/Android/i.test(navigator.userAgent) && (
              <a
                href={`intent://${window.location.host}/tenant#Intent;scheme=https;package=com.android.chrome;end`}
                className="inline-block mt-2 px-4 py-2 rounded-xl bg-brand-500 text-white text-sm font-semibold"
              >
                {t('open_in_chrome')}
              </a>
            )}
          </>
        ) : (
          <p className="text-gray-700 text-xs mt-2 font-medium">{env === 'ios' ? t('a2hs_ios') : t('a2hs_android')}</p>
        )}
      </div>
      <button onClick={dismiss} aria-label="Close" className="text-gray-400 hover:text-gray-600 text-sm">✕</button>
    </div>
  );
}
