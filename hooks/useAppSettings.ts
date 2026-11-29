'use client';

import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { AppSettings, DEFAULT_SETTINGS, parseSettings } from '@/lib/app-settings';

/** Live admin settings (settings/app). Falls back to "pass required" if missing or unreadable. */
export function useAppSettings() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onSnapshot(
      doc(db, 'settings', 'app'),
      (snap) => { setSettings(parseSettings(snap.data())); setLoading(false); },
      () => { setSettings(DEFAULT_SETTINGS); setLoading(false); }
    );
  }, []);

  return { settings, loading };
}
