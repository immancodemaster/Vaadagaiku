'use client';

import { useState } from 'react';
import { Phone, MapPin, Copy, Check, MessageCircle } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { trackPixel } from '@/lib/pixel';

interface Props {
  phone: string;
  address?: string;
  title: string;
  size?: 'sm' | 'md';
}

/** Digits only, with India's 91 prefix for 10-digit numbers (wa.me needs the country code). */
function waNumber(phone: string) {
  const d = phone.replace(/\D/g, '');
  return d.length === 10 ? `91${d}` : d;
}

/** Shown once a tenant has unlocked a listing: call, WhatsApp, copy, address. */
export default function ContactActions({ phone, address, title, size = 'sm' }: Props) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const pad = size === 'md' ? 'py-3' : 'py-2.5';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard blocked: number is visible anyway */ }
  };

  const waText = encodeURIComponent(t('wa_message').replace('{title}', title));

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <a
          href={`tel:${phone.replace(/\s/g, '')}`}
          onClick={() => trackPixel('Contact', { method: 'call' })}
          className={`flex items-center justify-center gap-2 bg-green-700 text-white ${pad} rounded-xl font-semibold text-sm active:bg-green-800`}
        >
          <Phone size={16} /> {t('call_owner')}
        </a>
        <a
          href={`https://wa.me/${waNumber(phone)}?text=${waText}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackPixel('Contact', { method: 'whatsapp' })}
          className={`flex items-center justify-center gap-2 bg-white text-green-800 border-2 border-green-700 ${pad} rounded-xl font-semibold text-sm active:bg-green-50`}
        >
          <MessageCircle size={16} /> {t('whatsapp')}
        </a>
      </div>

      <div className="flex items-center justify-between bg-gray-50 rounded-xl px-3 py-2">
        <span className="font-semibold text-gray-900 text-sm tracking-wide">{phone}</span>
        <button
          onClick={copy}
          className="flex items-center gap-1 text-xs font-medium text-gray-600 px-2 py-1 rounded-lg active:bg-gray-200"
          aria-label={t('copy_number')}
        >
          {copied ? <><Check size={14} /> {t('copied')}</> : <><Copy size={14} /> {t('copy_number')}</>}
        </button>
      </div>

      {address && (
        <div className="bg-gray-50 rounded-xl px-3 py-2 text-xs text-gray-600 flex items-start gap-2">
          <MapPin size={12} className="flex-shrink-0 mt-0.5 text-gray-400" />
          <span>{address}</span>
        </div>
      )}
    </div>
  );
}
