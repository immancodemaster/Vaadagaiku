'use client';

import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';

/** Android app only: Back goes one step back, and closes the app only on the first screen. */
export default function AndroidBackButton() {
  useEffect(() => {
    // Older app builds don't have the plugin; leave their Back button as it was.
    if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('App')) return;
    let remove: (() => void) | undefined;
    let gone = false;
    import('@capacitor/app').then(async ({ App }) => {
      const handle = await App.addListener('backButton', ({ canGoBack }) => {
        if (canGoBack) window.history.back();
        else App.exitApp();
      });
      if (gone) handle.remove();
      else remove = () => handle.remove();
    }).catch(() => {});
    return () => { gone = true; remove?.(); };
  }, []);
  return null;
}
