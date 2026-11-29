'use client';

import { Phone, MessageCircle } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { BUSINESS } from '@/lib/business';

// Digits only, with country code: "+91 86100 42353" -> "918610042353"
const DIGITS = BUSINESS.phone.replace(/\D/g, '');

/**
 * "Need help listing?" card for owners. Many owners (elderly, not used to apps) can call us and
 * we come to the property and post the listing for them (admin "Add listing for owner").
 */
export default function OwnerHelpCard({ compact = false }: { compact?: boolean }) {
  const { t } = useLanguage();
  const waText = encodeURIComponent(t('help_whatsapp_text'));

  return (
    <div className={`bg-green-50 border border-green-200 rounded-2xl ${compact ? 'px-4 py-3' : 'p-4'}`}>
      <p className={`font-bold text-green-800 ${compact ? 'text-sm' : 'text-base'}`}>{t('help_title')}</p>
      {!compact && <p className="text-green-700 text-sm mt-1">{t('help_desc')}</p>}
      <div className="grid grid-cols-2 gap-2 mt-3">
        <a
          href={`tel:+${DIGITS}`}
          className="flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl py-3 text-base"
        >
          <Phone size={18} /> {t('help_call')}
        </a>
        <a
          href={`https://wa.me/${DIGITS}?text=${waText}`}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-center gap-2 bg-white border-2 border-green-600 text-green-700 font-bold rounded-xl py-3 text-base"
        >
          <MessageCircle size={18} /> WhatsApp
        </a>
      </div>
      <p className="text-green-700 text-xs text-center mt-2">{BUSINESS.phone}</p>
    </div>
  );
}
