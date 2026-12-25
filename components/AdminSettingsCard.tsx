'use client';

import { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAppSettings } from '@/hooks/useAppSettings';
import { isFreeMode } from '@/lib/app-settings';
import { PASS_PRICE_INR } from '@/lib/pass-config';

const toDateInput = (ms: number | null) => (ms ? new Date(ms).toISOString().slice(0, 10) : '');

/** Admin switch: Tenant Pass on/off (launch offer), free daily limit, offer end date. */
export default function AdminSettingsCard() {
  const { settings, loading } = useAppSettings();
  const [passRequired, setPassRequired] = useState(true);
  const [limit, setLimit] = useState(5);
  const [until, setUntil] = useState('');
  const [homeDays, setHomeDays] = useState(14);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (loading) return;
    setPassRequired(settings.tenantPassRequired);
    setLimit(settings.freeDailyLimit);
    setUntil(toDateInput(settings.freeUntil));
    setHomeDays(settings.homeCardDays);
  }, [loading, settings]);

  const save = async () => {
    setSaving(true); setMsg('');
    try {
      // Offer ends at the end of the chosen day, India time.
      const freeUntil = until ? Timestamp.fromDate(new Date(`${until}T23:59:59+05:30`)) : null;
      await setDoc(doc(db, 'settings', 'app'), {
        tenantPassRequired: passRequired,
        freeDailyLimit: Math.max(1, Math.min(50, Math.round(limit) || 5)),
        freeUntil,
        ownerPaymentsEnabled: false,
        homeCardDays: Math.max(0, Math.min(365, Math.round(homeDays) || 0)),
        updatedAt: serverTimestamp(),
      }, { merge: true });
      setMsg('Saved ✅');
    } catch (e) {
      setMsg('Save failed: ' + (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const liveFree = isFreeMode(settings);

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-8">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-bold text-gray-900">⚙️ Payment settings</h2>
        <span className={`text-xs font-semibold px-2 py-1 rounded-full ${liveFree ? 'bg-green-100 text-green-700' : 'bg-brand-100 text-brand-700'}`}>
          Live now: {liveFree ? 'FREE launch offer' : `₹${PASS_PRICE_INR} Tenant Pass`}
        </span>
      </div>

      {loading ? <p className="text-sm text-gray-400">Loading…</p> : (
        <div className="space-y-4">
          <label className="flex items-center justify-between gap-4">
            <span>
              <span className="font-medium text-gray-900">Tenant Pass required</span>
              <span className="block text-xs text-gray-500">Off = tenants see owner contacts free (launch offer).</span>
            </span>
            <input type="checkbox" checked={passRequired} onChange={(e) => setPassRequired(e.target.checked)}
              className="h-5 w-5 accent-brand-500" />
          </label>

          {!passRequired && (
            <div className="grid sm:grid-cols-2 gap-4 bg-gray-50 rounded-xl p-4">
              <label className="text-sm">
                <span className="font-medium text-gray-900">Free contacts per tenant per day</span>
                <input type="number" min={1} max={50} value={limit} onChange={(e) => setLimit(Number(e.target.value))}
                  className="input-field mt-1" />
              </label>
              <label className="text-sm">
                <span className="font-medium text-gray-900">Offer ends on (optional)</span>
                <input type="date" value={until} onChange={(e) => setUntil(e.target.value)} className="input-field mt-1" />
                <span className="block text-xs text-gray-500 mt-1">After this date the ₹{PASS_PRICE_INR} pass turns on automatically.</span>
              </label>
            </div>
          )}

          <label className="flex items-center justify-between gap-4 opacity-60">
            <span>
              <span className="font-medium text-gray-900">Owner payments (₹99 Boost)</span>
              <span className="block text-xs text-gray-500">Coming later — owners list free for now.</span>
            </span>
            <input type="checkbox" checked={false} disabled className="h-5 w-5" />
          </label>

          <label className="block text-sm border-t border-gray-100 pt-4">
            <span className="font-medium text-gray-900">📲 &ldquo;Add to home screen&rdquo; card: show again after (days)</span>
            <span className="block text-xs text-gray-500">After a tenant closes it with ✕. 0 = show again on the next visit.</span>
            <input type="number" min={0} max={365} value={homeDays} onChange={(e) => setHomeDays(Number(e.target.value))}
              className="input-field mt-1 !w-32" />
          </label>

          <div className="flex items-center gap-3">
            <button onClick={save} disabled={saving} className="btn-primary !w-auto px-6">
              {saving ? 'Saving…' : 'Save settings'}
            </button>
            {msg && <span className="text-sm text-gray-600">{msg}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
