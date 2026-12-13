'use client';

import { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { parseCoords, isShortMapLink } from '@/lib/map-link';
import { authedPost } from '@/lib/api';

/** Owner pastes a Google Maps link; we read the pin's lat/lng from it. */
export default function MapLinkInput({ onResolved }: { onResolved: (lat: number, lng: number) => void }) {
  const { t } = useLanguage();
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const apply = async () => {
    const value = link.trim();
    if (!value) return;
    setErr('');
    const local = parseCoords(value);
    if (local) { onResolved(local.lat, local.lng); return; }
    if (!/^https:\/\//.test(value) || (!isShortMapLink(value) && !/google\.(com|co\.in)/.test(value))) {
      setErr(t('map_link_invalid')); return;
    }
    setBusy(true);
    try {
      const c = await authedPost<{ lat: number; lng: number }>('/api/resolve-map-link', { url: value });
      onResolved(c.lat, c.lng);
    } catch {
      setErr(t('map_link_failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3">
      <p className="text-xs text-gray-500 mb-1">{t('map_link_or')}</p>
      <div className="flex gap-2">
        <input type="url" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)}
          placeholder={t('map_link_placeholder')} className="input-field flex-1 text-sm" />
        <button type="button" onClick={apply} disabled={busy || !link.trim()}
          className="px-4 rounded-xl bg-brand-500 text-white text-sm font-semibold disabled:opacity-50">
          {busy ? '…' : t('map_link_use')}
        </button>
      </div>
      {err && <p className="text-red-500 text-xs mt-1">{err}</p>}
    </div>
  );
}
