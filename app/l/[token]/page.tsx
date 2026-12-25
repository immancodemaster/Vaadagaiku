'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signInWithCustomToken, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { useLanguage } from '@/contexts/LanguageContext';
import LoadingSpinner from '@/components/LoadingSpinner';

const homeFor = (role?: string) =>
  role === 'admin' ? '/admin' : role === 'lender' ? '/lender' : role === 'mediator' ? '/mediator' : role === 'tenant' ? '/tenant' : null;

/**
 * One-time login link from WhatsApp (/l/<token>). The link is used up from this script (POST),
 * so WhatsApp's link-preview robot can't spend it. Lands owners on /lender, tenants on /tenant.
 */
export default function LoginLinkPage({ params }: { params: { token: string } }) {
  const router = useRouter();
  const { t } = useLanguage();
  const [error, setError] = useState('');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        const res = await fetch('/api/login-link/redeem', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: params.token }),
        });
        const body = await res.json().catch(() => ({}));
        if (!body.success || !body.token) {
          setError(body.error === 'USED' ? t('link_used') : body.error === 'EXPIRED' ? t('link_expired') : t('link_invalid'));
          return;
        }
        if (auth.currentUser) await signOut(auth);
        const cred = await signInWithCustomToken(auth, body.token);
        const snap = await getDoc(doc(db, 'users', cred.user.uid));
        // New number with no profile yet: the login page asks for role and name (no OTP needed).
        const next: string = typeof body.next === 'string' && body.next.startsWith('/') && !body.next.startsWith('//') ? body.next : '/';
        if (!snap.exists()) {
          // New number with no profile yet: login page asks role and name (no OTP), then returns here.
          router.replace(next.startsWith('/tenant') ? `/login?role=tenant&next=${encodeURIComponent(next)}` : '/login');
          return;
        }
        const home = homeFor(snap.data()?.role) ?? '/';
        router.replace(home !== '/' && next.startsWith(home) ? next : home);
      } catch {
        setError(t('link_invalid'));
      }
    })();
  }, [params.token, router, t]);

  return (
    <div className="min-h-screen flex flex-col">
      <div className="bg-brand-500 px-6 pt-16 pb-10 text-white text-center">
        <div className="text-4xl font-bold mb-1">வாடகைக்கு</div>
        <div className="text-brand-100 text-sm">{t('tagline')}</div>
      </div>
      <div className="flex-1 bg-gray-50 px-6 pt-8">
        <div className="card p-6 text-center">
          {!error ? (
            <>
              <div className="flex justify-center mb-4"><LoadingSpinner /></div>
              <p className="text-gray-700 font-medium">{t('link_logging_in')}</p>
            </>
          ) : (
            <>
              <p className="text-red-600 font-medium mb-4">{error}</p>
              <Link href="/login" className="btn-primary inline-block">{t('link_go_login')}</Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
