'use client';

import { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { HandHelping, CheckCircle } from 'lucide-react';

/**
 * "Need help listing?" for owners. We do NOT show our own number (brokers could misuse it);
 * the owner leaves their number and our team calls back and visits to list the property.
 * Requests land in `helpRequests` (admin-only read) → Admin → Help requests.
 */
export default function OwnerHelpCard({ compact = false }: { compact?: boolean }) {
  const { firebaseUser, userProfile } = useAuth();
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(userProfile?.name ?? '');
  const [phone, setPhone] = useState(userProfile?.phone?.replace('+91', '') ?? '');
  const [area, setArea] = useState('');
  const [website, setWebsite] = useState(''); // honeypot: bots fill it, people never see it
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (website) { setDone(true); return; }
    if (!name.trim()) { setError(t('help_name')); return; }
    if (!/^[6-9]\d{9}$/.test(phone)) { setError(t('valid_phone')); return; }
    setError(''); setSending(true);
    try {
      await addDoc(collection(db, 'helpRequests'), {
        name: name.trim().slice(0, 60),
        phone: `+91${phone}`,
        area: area.trim().slice(0, 80),
        status: 'new',
        ...(firebaseUser ? { uid: firebaseUser.uid } : {}),
        createdAt: serverTimestamp(),
      });
      setDone(true);
    } catch {
      setError(t('help_failed'));
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <div className="bg-green-50 border border-green-200 rounded-2xl p-4 flex items-start gap-3">
        <CheckCircle className="text-green-600 flex-shrink-0 mt-0.5" size={22} />
        <div>
          <p className="font-bold text-green-800">{t('help_sent_title')}</p>
          <p className="text-green-700 text-sm mt-1">{t('help_sent_desc')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-green-50 border border-green-200 rounded-2xl ${compact ? 'px-4 py-3' : 'p-4'}`}>
      <p className={`font-bold text-green-800 ${compact ? 'text-sm' : 'text-base'}`}>{t('help_title')}</p>
      {(!compact || open) && <p className="text-green-700 text-sm mt-1">{t('help_desc')}</p>}

      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="w-full mt-3 flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl py-3 text-base"
        >
          <HandHelping size={18} /> {t('help_request')}
        </button>
      ) : (
        <div className="mt-3 space-y-2">
          <input type="text" placeholder={t('help_name')} value={name} maxLength={60}
            onChange={(e) => setName(e.target.value)} className="input-field" />
          <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden bg-white">
            <span className="px-3 py-3 text-gray-500 bg-gray-50 border-r border-gray-200 font-medium text-sm">+91</span>
            <input type="tel" inputMode="numeric" maxLength={10} placeholder={t('help_phone')} value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
              className="flex-1 min-w-0 px-3 py-3 focus:outline-none text-gray-900" />
          </div>
          <input type="text" placeholder={t('help_area')} value={area} maxLength={80}
            onChange={(e) => setArea(e.target.value)} className="input-field" />
          <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website}
            onChange={(e) => setWebsite(e.target.value)} className="hidden" />
          {error && <p className="text-red-600 text-sm">{error}</p>}
          <button onClick={submit} disabled={sending}
            className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white font-bold rounded-xl py-3 text-base">
            {sending ? '...' : t('help_submit')}
          </button>
        </div>
      )}
    </div>
  );
}
