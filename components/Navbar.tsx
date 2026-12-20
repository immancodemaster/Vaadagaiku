'use client';

import { useRouter } from 'next/navigation';
import { auth } from '@/lib/firebase';
import { signOut } from 'firebase/auth';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { LogOut, Plus, Bookmark } from 'lucide-react';

interface NavbarProps {
  showAdd?: boolean;
  onAdd?: () => void;
}

export default function Navbar({ showAdd, onAdd }: NavbarProps) {
  const { userProfile } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const router = useRouter();

  const handleSignOut = async () => {
    await signOut(auth);
    router.replace('/login');
  };

  return (
    <div className="bg-white/95 backdrop-blur border-b border-gray-100 px-4 pt-12 pb-3 sticky top-0 z-40">
      <div className="flex items-center justify-between">
        <button onClick={() => router.push('/')} className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" className="w-8 h-8" />
          <div className="text-brand-600 font-extrabold text-lg leading-none">{t('app_name')}</div>
        </button>

        <div className="flex items-center gap-2">
          {/* Language toggle */}
          <button
            onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}
            className="px-2.5 py-1.5 border border-gray-200 hover:bg-gray-50 rounded-lg text-gray-700 text-xs font-bold transition-colors"
          >
            {lang === 'en' ? 'தமிழ்' : 'EN'}
          </button>

          {showAdd && (
            <button
              onClick={onAdd}
              className="bg-brand-500 hover:bg-brand-600 text-white rounded-xl px-3 py-1.5 text-sm font-semibold flex items-center gap-1"
            >
              <Plus size={15} /> {t('add_property')}
            </button>
          )}

          {userProfile?.role === 'tenant' && (
            <button
              onClick={() => router.push('/tenant/saved')}
              className="p-2 rounded-full bg-gray-100 hover:bg-gray-200 transition-colors"
              title={t('saved_liked')}
            >
              <Bookmark size={16} className="text-gray-700" />
            </button>
          )}

          {!userProfile ? (
            <button
              onClick={() => router.push('/login')}
              className="bg-brand-500 hover:bg-brand-600 text-white rounded-xl px-3 py-1.5 text-sm font-semibold"
            >
              {t('login')}
            </button>
          ) : (
          <div className="flex items-center gap-2">
            <div className="text-right">
              <div className="text-gray-900 text-xs font-semibold">{userProfile?.name}</div>
              <div className="text-gray-500 text-xs">{userProfile?.role === 'lender' ? t('owner') : userProfile?.role === 'admin' ? 'Admin' : userProfile?.role === 'mediator' ? t('mediator') : t('tenant')}</div>
            </div>
            <button
              onClick={handleSignOut}
              className="p-2 rounded-full bg-gray-100 hover:bg-gray-200 transition-colors"
              title={t('sign_out')}
            >
              <LogOut size={16} className="text-gray-700" />
            </button>
          </div>
          )}
        </div>
      </div>
    </div>
  );
}
