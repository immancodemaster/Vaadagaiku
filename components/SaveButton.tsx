'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Heart } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { loginToListing } from '@/lib/login-return';
import { setListingSaved } from '@/lib/saves';

interface Props {
  propertyId: string;
  isSaved: boolean;
  onSaveToggle?: (saved: boolean) => void;
}

/** One Save button for the feed card and the detail sheet. */
export default function SaveButton({ propertyId, isSaved, onSaveToggle }: Props) {
  const { firebaseUser } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const [saved, setSaved] = useState(isSaved);
  const [busy, setBusy] = useState(false);

  useEffect(() => { setSaved(isSaved); }, [isSaved]);

  const toggle = async () => {
    if (!firebaseUser) return router.push(loginToListing(propertyId));
    if (busy) return;
    const next = !saved;
    setBusy(true);
    setSaved(next);
    try {
      await setListingSaved(firebaseUser.uid, propertyId, next);
      onSaveToggle?.(next);
    } catch {
      setSaved(!next); // did not save: show the true state again
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={saved}
      className={`flex items-center gap-1.5 min-h-[40px] px-3 rounded-full text-sm font-medium border whitespace-nowrap flex-shrink-0 transition-colors ${
        saved ? 'bg-red-50 border-red-300 text-red-600' : 'bg-white border-gray-200 text-gray-600'
      }`}
    >
      <Heart size={16} fill={saved ? 'currentColor' : 'none'} />
      {saved ? t('saved') : t('save')}
    </button>
  );
}
