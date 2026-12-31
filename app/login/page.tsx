'use client';

import Link from 'next/link';
import { LegalFooter } from '@/components/LegalPage';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { auth, db } from '@/lib/firebase';
import { RecaptchaVerifier, signInWithPhoneNumber, ConfirmationResult, signOut, signInWithCustomToken } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '@/contexts/AuthContext';
import { trackPixel } from '@/lib/pixel';
import { useLanguage } from '@/contexts/LanguageContext';
import LoadingSpinner from '@/components/LoadingSpinner';
import OwnerHelpCard from '@/components/OwnerHelpCard';
import { ArrowRight, RefreshCw, Home, Search, User, Users } from 'lucide-react';

declare global {
  interface Window { recaptchaVerifier: RecaptchaVerifier | null; }
}

type Step = 'role' | 'phone' | 'otp' | 'name' | 'wa';
type WaLogin = { code: string; secret: string; number: string; expiresAt: number };

// "Login with WhatsApp" shows only when our WhatsApp login number is set up (no SMS cost).
const WA_ENABLED = !!process.env.NEXT_PUBLIC_WA_LOGIN_NUMBER;
const WA_KEY = 'vg_wa_login';

// Where to go after login, e.g. back to the listing a tenant was viewing. Our own pages only.
const safeNext = (v: string | null | undefined) =>
  v && /^\/(tenant|lender|mediator)(\/[A-Za-z0-9_\-/]*)?(\?[A-Za-z0-9_=&\-]*)?$/.test(v) ? v : null;
const homeFor = (r: string) => (r === 'admin' ? '/admin' : r === 'lender' ? '/lender' : r === 'mediator' ? '/mediator' : '/tenant');
// Use the return path only when it is inside this role's own area.
const destFor = (r: string, next: string | null) => (next && next.startsWith(homeFor(r)) ? next : homeFor(r));
type Role = 'tenant' | 'lender' | 'mediator';

export default function LoginPage() {
  const [step, setStep]           = useState<Step>('role');
  const [role, setRole]           = useState<Role | null>(null);
  const [phone, setPhone]         = useState('');
  const [otp, setOtp]             = useState('');
  const [name, setName]           = useState('');
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');
  const [countdown, setCountdown] = useState(0);
  const [wa, setWa]               = useState<WaLogin | null>(null);
  const waPolling = useRef(false);
  const nextRef = useRef<string | null>(null);
  const confirmationRef = useRef<ConfirmationResult | null>(null);
  // 'mc' = OTP sent through our server (Message Central); 'firebase' = Firebase phone auth.
  const otpViaRef = useRef<'mc' | 'firebase'>('firebase');
  const router = useRouter();
  const { firebaseUser, userProfile, loading: authLoading, refreshProfile } = useAuth();
  const { t } = useLanguage();

  // Redirect if already logged in with a profile
  useEffect(() => {
    if (!authLoading && firebaseUser && userProfile) {
      if (nextRef.current === null) nextRef.current = safeNext(new URLSearchParams(window.location.search).get('next'));
      router.replace(destFor(userProfile.role, nextRef.current));
    }
  }, [authLoading, firebaseUser, userProfile, router]);

  // Coming from "Contact owner" (/login?role=tenant): skip the role step.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    nextRef.current = safeNext(params.get('next'));
    const r = params.get('role');
    if (r === 'tenant' || r === 'lender' || r === 'mediator') { setRole(r); setStep('phone'); }
  }, []);

  // Came back after WhatsApp reloaded this page: carry on waiting for the same code.
  useEffect(() => {
    if (!WA_ENABLED) return;
    try {
      const saved = JSON.parse(localStorage.getItem(WA_KEY) || 'null');
      if (saved?.code && Date.now() < saved.expiresAt && (saved.role === 'tenant' || saved.role === 'lender' || saved.role === 'mediator')) {
        setRole(saved.role);
        if (saved.next) nextRef.current = safeNext(saved.next);
        setWa({ code: saved.code, secret: saved.secret, number: saved.number, expiresAt: saved.expiresAt });
        setStep('wa');
      } else localStorage.removeItem(WA_KEY);
    } catch {}
  }, []);

  const clearWa = () => { try { localStorage.removeItem(WA_KEY); } catch {} };

  const startWaLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/wa-login/start', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ next: nextRef.current ?? (role ? homeFor(role) : null) }),
      });
      const body = await res.json().catch(() => ({}));
      if (!body.enabled || !body.code) { setError(t('wa_login_failed')); return; }
      const next: WaLogin = { code: body.code, secret: body.secret, number: body.number, expiresAt: body.expiresAt };
      try { localStorage.setItem(WA_KEY, JSON.stringify({ ...next, role, next: nextRef.current })); } catch {}
      setWa(next);
      setStep('wa');
    } catch {
      setError(t('wa_login_failed'));
    } finally {
      setLoading(false);
    }
  };

  const pollWa = async () => {
    if (!wa || waPolling.current) return;
    waPolling.current = true;
    try {
      const res = await fetch('/api/wa-login/status', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: wa.code, secret: wa.secret }),
      });
      const body = await res.json().catch(() => ({}));
      if (body.status === 'verified' && body.token) {
        clearWa();
        setWa(null);
        if (auth.currentUser) await signOut(auth);
        const result = await signInWithCustomToken(auth, body.token);
        const snap = await getDoc(doc(db, 'users', result.user.uid));
        if (!snap.exists()) setStep('name'); // new user — ask for name; existing users are redirected
      } else if (body.status === 'expired' || (body.status === 'pending' && Date.now() > wa.expiresAt)) {
        clearWa(); setWa(null); setStep('phone'); setError(t('wa_code_expired'));
      } else if (body.status === 'invalid') {
        clearWa(); setWa(null); setStep('phone'); setError(t('wa_login_failed'));
      }
    } catch {
      // network blip: the next poll tries again
    } finally {
      waPolling.current = false;
    }
  };

  // While waiting, check every few seconds, and at once when they come back from WhatsApp.
  useEffect(() => {
    if (step !== 'wa' || !wa) return;
    const id = setInterval(pollWa, 2500);
    const onVisible = () => { if (document.visibilityState === 'visible') pollWa(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, wa]);

  // Already verified the phone earlier but left before saving a name: finish signup
  // without a new OTP (each OTP SMS costs money).
  useEffect(() => {
    if (authLoading || !firebaseUser || userProfile) return;
    if (step === 'phone' && role) setStep('name');
  }, [authLoading, firebaseUser, userProfile, step, role]);

  // Cheap guard against repeated SMS: at most 3 OTPs per number per hour on this device.
  const OTP_LIMIT = 3;
  const otpSendsKey = (digits: string) => `vg_otp_sends_${digits}`;
  const recentSends = (digits: string): number[] => {
    try {
      const list: number[] = JSON.parse(localStorage.getItem(otpSendsKey(digits)) || '[]');
      return list.filter((ts) => Date.now() - ts < 60 * 60 * 1000);
    } catch { return []; }
  };
  const noteSend = (digits: string) => {
    try { localStorage.setItem(otpSendsKey(digits), JSON.stringify([...recentSends(digits), Date.now()])); } catch {}
  };

  useEffect(() => {
    if (countdown > 0) {
      const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [countdown]);

  // reCAPTCHA can't be rendered twice into the same element (and clearing innerHTML doesn't
  // reset it), so every attempt gets a brand-new child element inside #recaptcha-container.
  const resetRecaptcha = () => {
    try { window.recaptchaVerifier?.clear(); } catch {}
    window.recaptchaVerifier = null;
    const host = document.getElementById('recaptcha-container');
    if (host) host.replaceChildren();
  };

  const getRecaptcha = () => {
    if (!window.recaptchaVerifier) {
      const host = document.getElementById('recaptcha-container');
      const el = document.createElement('div');
      host?.appendChild(el);
      window.recaptchaVerifier = new RecaptchaVerifier(auth, el, {
        size: 'invisible',
        callback: () => {},
        'expired-callback': resetRecaptcha,
      });
    }
    return window.recaptchaVerifier;
  };

  // Instagram / Facebook in-app browsers sometimes block the OTP check.
  const inAppBrowser = () => typeof navigator !== 'undefined' && /Instagram|FBAN|FBAV|FB_IAB/i.test(navigator.userAgent);

  const sendOtp = async () => {
    setError('');
    const digits = phone.replace(/\D/g, '');
    if (digits.length !== 10) { setError(t('valid_phone')); return; }
    if (firebaseUser && !userProfile) { setStep('name'); return; }
    if (recentSends(digits).length >= OTP_LIMIT) { setError(t('err_otp_limit')); return; }
    setLoading(true);
    // First try our server OTP (Message Central). If it isn't set up, fall back to Firebase SMS.
    try {
      const res = await fetch('/api/otp/send', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: digits }),
      });
      const body = await res.json().catch(() => ({}));
      if (!body.fallback) {
        if (body.success) {
          if (auth.currentUser) await signOut(auth);
          otpViaRef.current = 'mc';
          noteSend(digits);
          setOtp(''); // a resend must not keep the old code in the box
          setStep('otp');
          setCountdown(30);
        } else if (body.error === 'TOO_MANY') setError(t('err_otp_limit'));
        else if (body.error === 'INVALID_PHONE') setError(t('valid_phone'));
        else setError(t('err_otp_send'));
        setLoading(false);
        return;
      }
    } catch {
      // network error talking to our server: try Firebase below
    }
    try {
      otpViaRef.current = 'firebase';
      if (auth.currentUser) await signOut(auth);
      resetRecaptcha();
      const verifier = getRecaptcha();
      const result = await signInWithPhoneNumber(auth, `+91${digits}`, verifier);
      noteSend(digits);
      confirmationRef.current = result;
      setOtp('');
      setStep('otp');
      setCountdown(30);
    } catch (err: any) {
      resetRecaptcha();
      const code: string = err?.code ?? '';
      if (code.includes('too-many-requests'))   setError(t('err_too_many'));
      else if (code.includes('quota-exceeded')) setError(t('err_otp_quota'));
      else if (code.includes('unauthorized-domain')) setError(t('err_otp_domain'));
      else if (code.includes('billing-not-enabled')) setError(t('err_otp_billing'));
      else if (code.includes('operation-not-allowed')) setError(t('err_otp_send'));
      else {
        console.error('[login] send OTP failed', code, err?.message);
        setError(inAppBrowser()
          ? t('err_otp_inapp')
          : t('err_otp_send'));
      }
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async () => {
    if (otpViaRef.current === 'firebase' && !confirmationRef.current) return;
    setError('');
    if (otp.length !== 6) { setError(t('err_otp_6')); return; }
    setLoading(true);
    if (otpViaRef.current === 'mc') {
      try {
        const res = await fetch('/api/otp/verify', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: phone.replace(/\D/g, ''), code: otp }),
        });
        const body = await res.json().catch(() => ({}));
        if (!body.success || !body.token) {
          if (body.error === 'WRONG') setError(t('err_otp_wrong'));
          else if (body.error === 'EXPIRED') {
            // Let them resend straight away instead of waiting for the timer.
            setError(t('err_otp_expired'));
            setOtp('');
            setCountdown(0);
          }
          else setError(t('err_otp_send'));
          return;
        }
        const result = await signInWithCustomToken(auth, body.token);
        const snap = await getDoc(doc(db, 'users', result.user.uid));
        if (!snap.exists()) setStep('name'); // new user — ask for name; existing users are redirected
      } catch {
        setError(t('err_otp_send'));
      } finally {
        setLoading(false);
      }
      return;
    }
    try {
      const result = await confirmationRef.current!.confirm(otp);
      const snap = await getDoc(doc(db, 'users', result.user.uid));
      if (snap.exists()) {
        // existing user — AuthContext will redirect
      } else {
        // new user — ask for name
        setStep('name');
      }
    } catch (err: any) {
      const code: string = err?.code ?? '';
      if (code.includes('invalid-verification-code')) setError(t('err_otp_wrong'));
      else if (code.includes('code-expired'))         setError(t('err_otp_expired'));
      else setError(`Error: ${code || err?.message}`);
    } finally {
      setLoading(false);
    }
  };

  const saveName = async () => {
    if (!name.trim()) { setError(t('enter_name')); return; }
    if (!firebaseUser) return;
    setLoading(true);
    setError('');
    try {
      const existing = await getDoc(doc(db, 'users', firebaseUser.uid));
      if (existing.exists()) { await refreshProfile(); return; } // AuthContext redirects
      await setDoc(doc(db, 'users', firebaseUser.uid), {
        name: name.trim(),
        phone: firebaseUser.phoneNumber ?? '',
        role: role!,
        createdAt: serverTimestamp(),
      });
      await refreshProfile();
      trackPixel('CompleteRegistration', { content_name: role === 'lender' ? 'owner' : role === 'mediator' ? 'mediator' : 'tenant' });
      router.replace(destFor(role!, nextRef.current));
    } catch {
      setError(t('failed_save'));
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return <div className="flex items-center justify-center min-h-screen"><LoadingSpinner /></div>;
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <div className="bg-brand-500 px-6 pt-16 pb-10 text-white text-center">
        <div className="text-4xl font-bold mb-1">வாடகைக்கு</div>
        <div className="text-brand-100 text-sm">{t('tagline')}</div>
      </div>

      <div className="flex-1 bg-gray-50 px-6 pt-8">

        {/* ── STEP 1: Role ── */}
        {step === 'role' && (
          <div className="card p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-1">{t('i_am_a')}</h2>
            <p className="text-gray-500 text-sm mb-6">{t('choose_role')}</p>

            <div className="grid grid-cols-2 gap-4 mb-6">
              <button
                onClick={() => setRole('tenant')}
                className={`flex flex-col items-center py-6 rounded-2xl border-2 transition-all gap-2 ${
                  role === 'tenant'
                    ? 'border-brand-500 bg-brand-50 text-brand-600'
                    : 'border-gray-200 bg-white text-gray-500'
                }`}
              >
                <Search size={36} />
                <span className="font-bold text-sm">{t('tenant')}</span>
                <span className="text-xs text-gray-400 text-center leading-tight">{t('tenant_desc')}</span>
              </button>

              <button
                onClick={() => setRole('lender')}
                className={`flex flex-col items-center py-6 rounded-2xl border-2 transition-all gap-2 ${
                  role === 'lender'
                    ? 'border-brand-500 bg-brand-50 text-brand-600'
                    : 'border-gray-200 bg-white text-gray-500'
                }`}
              >
                <Home size={36} />
                <span className="font-bold text-sm">{t('owner')}</span>
                <span className="text-xs text-gray-400 text-center leading-tight">{t('owner_desc')}</span>
              </button>

              <button
                onClick={() => setRole('mediator')}
                className={`col-span-2 flex items-center justify-center py-3 rounded-2xl border-2 transition-all gap-3 ${
                  role === 'mediator'
                    ? 'border-brand-500 bg-brand-50 text-brand-600'
                    : 'border-gray-200 bg-white text-gray-500'
                }`}
              >
                <Users size={24} />
                <span className="font-bold text-sm">{t('mediator')}</span>
                <span className="text-xs text-gray-400 leading-tight">{t('mediator_desc')}</span>
              </button>
            </div>

            <button
              onClick={() => { if (!role) { setError(t('select_role')); return; } setError(''); setStep(firebaseUser && !userProfile ? 'name' : 'phone'); }}
              className="btn-primary flex items-center justify-center gap-2"
            >
              {t('continue_btn')} <ArrowRight size={16} />
            </button>

            {error && <p className="text-red-500 text-sm mt-3 text-center">{error}</p>}
          </div>
        )}

        {/* ── STEP 2: Phone ── */}
        {step === 'phone' && (
          <div className="card p-6">
            <button onClick={() => { setStep('role'); setError(''); }} className="text-brand-500 text-sm font-medium mb-4 flex items-center gap-1">
              ← {t('back')}
            </button>
            <h2 className="text-xl font-bold text-gray-900 mb-1">
              {role === 'tenant' ? t('find_your_home') : t('list_your_property')}
            </h2>
            <p className="text-gray-500 text-sm mb-6">{t('sign_in_mobile')}</p>

            {WA_ENABLED && (
              <>
                <button
                  onClick={startWaLogin}
                  disabled={loading}
                  className="w-full py-3 rounded-xl font-semibold text-white bg-[#25D366] hover:bg-[#1ebe5b] flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {loading ? <LoadingSpinner size="sm" /> : <>💬 {t('wa_login_btn')}</>}
                </button>
                <div className="flex items-center gap-3 my-5 text-gray-400 text-xs">
                  <div className="flex-1 h-px bg-gray-200" /> {t('wa_or')} <div className="flex-1 h-px bg-gray-200" />
                </div>
              </>
            )}

            {inAppBrowser() && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mb-4">
                <p className="text-amber-800 text-sm">{t('inapp_login_note')}</p>
                {/Android/i.test(navigator.userAgent) && (
                  <a
                    href={`intent://${window.location.host}${window.location.pathname}${window.location.search}#Intent;scheme=https;package=com.android.chrome;end`}
                    className="inline-block mt-2 text-sm font-semibold text-brand-600 underline"
                  >
                    {t('open_in_chrome')}
                  </a>
                )}
              </div>
            )}

            <label className="label">{t('mobile_number')}</label>
            <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden bg-white focus-within:ring-2 focus-within:ring-brand-400 mb-4">
              <span className="px-3 py-3 text-gray-500 bg-gray-50 border-r border-gray-200 font-medium">+91</span>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                onKeyDown={(e) => e.key === 'Enter' && sendOtp()}
                className="flex-1 min-w-0 px-3 py-3 focus:outline-none text-gray-900"
                autoFocus
              />
            </div>

            {error && <div className="bg-red-50 border border-red-200 rounded-xl px-3 py-2 mb-4"><p className="text-red-600 text-sm">{error}</p></div>}

            <button onClick={sendOtp} disabled={loading} className="btn-primary flex items-center justify-center gap-2">
              {loading ? <LoadingSpinner size="sm" /> : <>{t('send_otp')} <ArrowRight size={16} /></>}
            </button>
            {/* reCAPTCHA badge is hidden (globals.css); Google requires this notice instead. */}
            <p className="text-[11px] text-gray-400 text-center mt-3 leading-snug">
              Protected by reCAPTCHA · Google{' '}
              <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer" className="underline">Privacy</a> &amp;{' '}
              <a href="https://policies.google.com/terms" target="_blank" rel="noreferrer" className="underline">Terms</a> apply
            </p>
          </div>
        )}

        {/* ── WhatsApp login: send the code, then wait here ── */}
        {step === 'wa' && wa && (
          <div className="card p-6 text-center">
            <button onClick={() => { clearWa(); setWa(null); setStep('phone'); setError(''); }} className="text-brand-500 text-sm font-medium mb-4 flex items-center gap-1">
              ← {t('back')}
            </button>
            <h2 className="text-xl font-bold text-gray-900 mb-1">{t('wa_login_title')}</h2>
            <p className="text-gray-500 text-sm mb-5">{t('wa_login_help')}</p>
            <div className="text-3xl font-bold tracking-widest text-gray-900 mb-5">{wa.code}</div>
            <a
              href={`https://wa.me/${wa.number}?text=${encodeURIComponent(`Vaadagaiku login code: ${wa.code}`)}`}
              target="_blank"
              rel="noreferrer"
              className="block w-full py-3 rounded-xl font-semibold text-white bg-[#25D366] hover:bg-[#1ebe5b] mb-5"
            >
              💬 {t('wa_open')}
            </a>
            <div className="flex items-center justify-center gap-2 text-gray-500 text-sm">
              <LoadingSpinner size="sm" /> {t('wa_waiting')}
            </div>
          </div>
        )}

        {/* ── STEP 3: OTP ── */}
        {step === 'otp' && (
          <div className="card p-6">
            <button onClick={() => { setStep('phone'); setOtp(''); setError(''); }} className="text-brand-500 text-sm font-medium mb-4 flex items-center gap-1">
              ← {t('back')}
            </button>
            <h2 className="text-xl font-bold text-gray-900 mb-1">{t('enter_otp')}</h2>
            <p className="text-gray-500 text-sm mb-6">{t('sent_to')} +91 {phone}</p>

            <label className="label">{t('otp_6digit')}</label>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={6}
              placeholder="• • • • • •"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              onKeyDown={(e) => e.key === 'Enter' && verifyOtp()}
              className="input-field text-center text-2xl tracking-widest mb-4"
              autoFocus
            />

            {error && <div className="bg-red-50 border border-red-200 rounded-xl px-3 py-2 mb-4"><p className="text-red-600 text-sm">{error}</p></div>}

            <button onClick={verifyOtp} disabled={loading} className="btn-primary flex items-center justify-center gap-2 mb-4">
              {loading ? <LoadingSpinner size="sm" /> : t('verify_continue')}
            </button>

            <div className="text-center">
              {countdown > 0
                ? <span className="text-gray-400 text-sm">{t('resend_in')} {countdown}s</span>
                : <button onClick={sendOtp} disabled={loading} className="text-brand-500 text-sm font-medium flex items-center gap-1 mx-auto"><RefreshCw size={14} /> {t('resend_otp')}</button>
              }
            </div>
          </div>
        )}

        {/* ── STEP 4: Name (new users only) ── */}
        {step === 'name' && (
          <div className="card p-6">
            <div className="w-14 h-14 bg-brand-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <User size={28} className="text-brand-500" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-1 text-center">{t('what_is_your_name')}</h2>
            <p className="text-gray-500 text-sm mb-6 text-center">{t('name_shown')}</p>

            <label className="label">{t('your_name')}</label>
            <input
              type="text"
              placeholder={t('name_placeholder')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && saveName()}
              className="input-field mb-4"
              autoFocus
            />

            {error && <div className="bg-red-50 border border-red-200 rounded-xl px-3 py-2 mb-4"><p className="text-red-600 text-sm">{error}</p></div>}

            <button onClick={saveName} disabled={loading} className="btn-primary flex items-center justify-center gap-2">
              {loading ? <LoadingSpinner size="sm" /> : t('get_started')}
            </button>
          </div>
        )}

        {role === 'lender' && (step === 'role' || step === 'phone') && (
          <div className="mt-4"><OwnerHelpCard compact /></div>
        )}

        <p className="text-center text-gray-400 text-xs mt-6 px-4 pb-3">
          {t('agree_prefix')}{' '}
          <Link href="/terms" className="underline hover:text-brand-700">{t('terms_of_service')}</Link> {t('and')}{' '}
          <Link href="/privacy" className="underline hover:text-brand-700">{t('privacy_policy')}</Link>{t('agree_suffix')}
        </p>
        <div className="pb-8"><LegalFooter /></div>
      </div>

      <div id="recaptcha-container" />
    </div>
  );
}
