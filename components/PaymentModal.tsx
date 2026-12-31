'use client';

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { usePass } from '@/hooks/usePass';
import { useBackToClose } from '@/hooks/useBackToClose';
import { useAppSettings } from '@/hooks/useAppSettings';
import { isFreeMode } from '@/lib/app-settings';
import { authedPost, ApiError } from '@/lib/api';
import { PASS_CONTACTS, PASS_DAYS, PASS_PRICE_INR } from '@/lib/pass-config';
import { Property } from '@/types';
import LoadingSpinner from './LoadingSpinner';
import { Lock, X, ShieldCheck, Ticket, Gift } from 'lucide-react';

declare global {
  interface Window {
    Cashfree?: (opts: { mode: 'sandbox' | 'production' }) => {
      checkout: (opts: { paymentSessionId: string; redirectTarget: '_modal' | '_self' }) =>
        Promise<{ error?: { message?: string }; paymentDetails?: unknown; redirect?: boolean }>;
    };
  }
}

interface Props {
  property: Property;
  onClose: () => void;
  onSuccess: (phone: string, address: string) => void;
}

const CF_MODE = process.env.NEXT_PUBLIC_CASHFREE_ENV === 'production' ? 'production' : 'sandbox';

function loadCashfree(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Cashfree) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Confirm with our server (which asks Cashfree). UPI can take a few seconds to settle. */
export async function confirmPass(orderId: string, attempts = 8): Promise<boolean> {
  for (let i = 0; i < attempts; i++) {
    const res = await authedPost<{ success: boolean; status: string }>('/api/pass/confirm', { orderId });
    if (res.success) return true;
    await sleep(2500);
  }
  return false;
}

export default function PaymentModal({ property, onClose, onSuccess }: Props) {
  useBackToClose(onClose);
  const { userProfile } = useAuth();
  const { t } = useLanguage();
  const { pass, loading: passLoading } = usePass();
  const { settings, loading: settingsLoading } = useAppSettings();
  const free = isFreeMode(settings);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const unlock = async () => {
    const res = await authedPost<{ contact: { phone: string; address: string } }>('/api/unlock', {
      propertyId: property.id,
    });
    onSuccess(res.contact.phone, res.contact.address);
  };

  const handleUsePass = async () => {
    setError(''); setBusy(true);
    try {
      await unlock();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : (err as Error).message;
      setError(msg === 'NO_PASS' ? t('pass_none') : msg === 'FREE_LIMIT' ? t('free_limit_reached') : msg);
      setBusy(false);
    }
  };

  const handleBuyPass = async () => {
    if (!userProfile) return;
    setError(''); setBusy(true);
    try {
      if (!(await loadCashfree()) || !window.Cashfree) {
        throw new Error(t('pay_gateway_load_failed'));
      }
      const { orderId, paymentSessionId } = await authedPost<{ orderId: string; paymentSessionId: string }>(
        '/api/pass/create-order'
      );
      const result = await window.Cashfree({ mode: CF_MODE }).checkout({ paymentSessionId, redirectTarget: '_modal' });
      if (result.error) {
        // User closed the popup or payment failed — nothing was charged for a failed attempt.
        throw new Error(result.error.message || t('pay_failed'));
      }
      if (!(await confirmPass(orderId))) throw new Error(t('pay_pending'));
      await unlock();
    } catch (err) {
      setError((err as Error).message || t('pay_failed'));
      setBusy(false);
    }
  };

  const expiry = pass ? new Date(pass.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-end justify-center" onClick={onClose}>
      <div className="bg-white w-full max-w-md rounded-t-3xl p-6 pb-10" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2 text-gray-900 font-bold text-lg">
            <Lock size={20} className="text-brand-500" />
            {t('unlock_contact')}
          </div>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-100">
            <X size={20} className="text-gray-500" />
          </button>
        </div>

        <div className="bg-brand-50 rounded-2xl p-4 mb-5">
          <div className="font-semibold text-gray-900 mb-1 truncate">{property.title}</div>
          <div className="text-gray-500 text-sm">{property.location}</div>
        </div>

        {passLoading || settingsLoading ? (
          <div className="flex justify-center py-6"><LoadingSpinner /></div>
        ) : free ? (
          <>
            <div className="flex items-start gap-3 mb-6 bg-green-50 rounded-xl px-4 py-3">
              <Gift size={18} className="text-green-600 flex-shrink-0 mt-0.5" />
              <span className="text-sm text-green-800">
                <b>{t('free_offer_title')}</b><br />
                {t('free_offer_desc').replace('{n}', String(settings.freeDailyLimit))}
                {settings.freeUntil && (
                  <> · {t('pass_valid_till')} {new Date(settings.freeUntil).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</>
                )}
              </span>
            </div>
            {error && <p className="text-red-500 text-sm mb-4 text-center">{error}</p>}
            <button onClick={handleUsePass} disabled={busy} className="btn-primary flex items-center justify-center gap-2">
              {busy ? <LoadingSpinner size="sm" /> : t('free_unlock')}
            </button>
          </>
        ) : pass ? (
          <>
            <div className="flex items-center gap-3 mb-6 bg-green-50 rounded-xl px-4 py-3">
              <Ticket size={18} className="text-green-600 flex-shrink-0" />
              <span className="text-sm text-green-800">
                {t('pass_active')}: <b>{pass.contactsLeft}/{pass.contactsLimit}</b> {t('pass_contacts_left')} · {t('pass_valid_till')} {expiry}
              </span>
            </div>
            {error && <p className="text-red-500 text-sm mb-4 text-center">{error}</p>}
            <button onClick={handleUsePass} disabled={busy} className="btn-primary flex items-center justify-center gap-2">
              {busy ? <LoadingSpinner size="sm" /> : t('pass_use_one')}
            </button>
          </>
        ) : (
          <>
            <div className="bg-gray-50 rounded-xl px-4 py-3 mb-4">
              <div className="flex items-center justify-between">
                <span className="text-gray-900 font-semibold">{t('pass_name')}</span>
                <span className="text-2xl font-bold text-brand-500">₹{PASS_PRICE_INR}</span>
              </div>
              <p className="text-sm text-gray-500 mt-1">
                {PASS_CONTACTS} {t('pass_owner_contacts')} · {PASS_DAYS} {t('pass_days')}
              </p>
            </div>
            <div className="flex items-center gap-3 mb-6">
              <ShieldCheck size={16} className="text-green-500 flex-shrink-0" />
              <span className="text-sm text-gray-500">{t('pass_benefit')}</span>
            </div>
            {error && <p className="text-red-500 text-sm mb-4 text-center">{error}</p>}
            <button onClick={handleBuyPass} disabled={busy} className="btn-primary flex items-center justify-center gap-2">
              {busy ? <LoadingSpinner size="sm" /> : `${t('pass_buy')} ₹${PASS_PRICE_INR}`}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
