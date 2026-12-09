'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { usePass } from '@/hooks/usePass';
import { useAppSettings } from '@/hooks/useAppSettings';
import { isFreeMode } from '@/lib/app-settings';
import { PASS_CONTACTS, PASS_DAYS, PASS_PRICE_INR } from '@/lib/pass-config';
import { Property } from '@/types';
import PaymentModal from './PaymentModal';
import { MapPin, Phone, MessageCircle, Copy, Check } from 'lucide-react';

interface Props {
  property: Property;
  unlockedPhone?: string;
  unlockedAddress?: string;
  onUnlock?: (phone: string, address: string) => void;
  large?: boolean;
}

/** Digits for tel:/wa.me, with India's 91 prefix for 10-digit numbers. */
function intlDigits(phone: string) {
  const d = phone.replace(/\D/g, '');
  return d.length === 10 ? `91${d}` : d;
}

/**
 * Tenant-facing contact area of a listing.
 * Locked: one "Contact owner" button whose hint shows the real state (guest / free offer / pass left / buy pass).
 * Unlocked: big Call + WhatsApp buttons, plus the address.
 */
export default function ContactActions({ property, unlockedPhone, unlockedAddress, onUnlock, large }: Props) {
  const router = useRouter();
  const { firebaseUser } = useAuth();
  const { t } = useLanguage();
  const { pass } = usePass();
  const { settings } = useAppSettings();
  const [showPayModal, setShowPayModal] = useState(false);
  const [copied, setCopied] = useState(false);

  const pad = large ? 'py-3' : 'py-2.5';

  if (unlockedPhone) {
    const digits = intlDigits(unlockedPhone);
    const msg = t('wa_message').replace('{title}', property.title).replace('{location}', property.location);
    const copyPhone = async () => {
      try { await navigator.clipboard.writeText(unlockedPhone); } catch { return; }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    };
    return (
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <a
            href={`tel:+${digits}`}
            className={`flex items-center justify-center gap-2 bg-green-700 text-white ${pad} rounded-xl font-semibold text-sm`}
          >
            <Phone size={16} /> {t('call_owner')}
          </a>
          <a
            href={`https://wa.me/${digits}?text=${encodeURIComponent(msg)}`}
            target="_blank" rel="noopener noreferrer"
            className={`flex items-center justify-center gap-2 bg-white border-2 border-green-700 text-green-800 ${pad} rounded-xl font-semibold text-sm`}
          >
            <MessageCircle size={16} /> {t('whatsapp')}
          </a>
        </div>
        <div className="flex items-center justify-between bg-green-50 rounded-xl px-3 py-2">
          <span className="font-semibold text-green-800 text-sm">{unlockedPhone}</span>
          <button onClick={copyPhone} className="text-green-700 p-1" aria-label="Copy phone number">
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </button>
        </div>
        {unlockedAddress && (
          <div className="bg-gray-50 rounded-xl px-3 py-2 text-xs text-gray-600 flex items-start gap-2">
            <MapPin size={12} className="flex-shrink-0 mt-0.5 text-gray-400" />
            <span>{unlockedAddress}</span>
          </div>
        )}
      </div>
    );
  }

  const hint = !firebaseUser
    ? t('contact_login_hint')
    : isFreeMode(settings)
      ? t('contact_free_hint')
      : pass
        ? t('contact_pass_hint').replace('{n}', String(pass.contactsLeft))
        : t('contact_buy_hint').replace('{p}', String(PASS_PRICE_INR)).replace('{c}', String(PASS_CONTACTS)).replace('{d}', String(PASS_DAYS));

  const handleClick = () => {
    if (!firebaseUser) { router.push('/login?role=tenant'); return; }
    setShowPayModal(true);
  };

  return (
    <>
      <button
        onClick={handleClick}
        className={`w-full flex items-center justify-center gap-2 bg-orange-700 text-white ${pad} rounded-xl font-semibold text-sm hover:bg-orange-800 transition-colors`}
      >
        <Phone size={15} /> {t('contact_owner')}
      </button>
      <p className="text-center text-xs text-gray-500 mt-1.5">{hint}</p>

      {showPayModal && (
        <PaymentModal
          property={property}
          onClose={() => setShowPayModal(false)}
          onSuccess={(phone, address) => { setShowPayModal(false); onUnlock?.(phone, address); }}
        />
      )}
    </>
  );
}
