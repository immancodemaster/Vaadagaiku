'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { collection, doc, getDocs, query, serverTimestamp, updateDoc, where, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { TOWNS, AREAS, TownId } from '@/lib/areas';
import {
  BHK_OPTIONS, TENANT_OPTIONS, NEED_OPTIONS, MOVE_OPTIONS, MAX_BUDGET, labelOf,
  Demand, DemandBhk, DemandTenants, DemandNeed, DemandMoveBy,
} from '@/lib/demand';
import Navbar from '@/components/Navbar';
import LoadingSpinner from '@/components/LoadingSpinner';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';

const chip = (on: boolean) =>
  `px-3 py-1.5 rounded-full border text-sm ${on ? 'bg-brand-500 border-brand-500 text-white' : 'bg-white border-gray-200 text-gray-700'}`;

export default function DemandPage() {
  const { firebaseUser, userProfile, loading } = useAuth();
  const { lang } = useLanguage();
  const ta = lang === 'ta';
  const router = useRouter();

  const [town, setTown] = useState<TownId>('thanjavur');
  const [area, setArea] = useState('');
  const [budget, setBudget] = useState('');
  const [bhk, setBhk] = useState<DemandBhk | ''>('');
  const [tenants, setTenants] = useState<DemandTenants | ''>('');
  const [needs, setNeeds] = useState<DemandNeed[]>([]);
  const [moveBy, setMoveBy] = useState<DemandMoveBy>('15d');
  const [note, setNote] = useState('');
  const [consent, setConsent] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [mine, setMine] = useState<Demand[]>([]);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!firebaseUser) { router.replace('/login?role=tenant&next=/tenant/demand'); return; }
    if (userProfile && userProfile.role !== 'tenant') router.replace('/');
  }, [loading, firebaseUser, userProfile, router]);

  const loadMine = async () => {
    if (!firebaseUser) return;
    const snap = await getDocs(query(collection(db, 'demands'), where('uid', '==', firebaseUser.uid)));
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Demand));
    list.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
    setMine(list);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadMine(); }, [firebaseUser]);

  const toggleNeed = (n: DemandNeed) =>
    setNeeds((prev) => (prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]));

  const submit = async () => {
    if (!firebaseUser || !userProfile) return;
    const b = Number(budget);
    if (!area.trim()) { setError(ta ? 'பகுதியை எழுதுங்கள்' : 'Enter the area'); return; }
    if (!b || b <= 0 || b > MAX_BUDGET) { setError(ta ? 'மாத வாடகை பட்ஜெட் எழுதுங்கள்' : 'Enter your monthly rent budget'); return; }
    if (!bhk) { setError(ta ? 'BHK தேர்வு செய்யுங்கள்' : 'Choose BHK'); return; }
    if (!tenants) { setError(ta ? 'யார் தங்குவார்கள்?' : 'Who will stay?'); return; }
    setError('');
    setSaving(true);
    try {
      const ref = doc(collection(db, 'demands'));
      const batch = writeBatch(db);
      batch.set(ref, {
        uid: firebaseUser.uid,
        town,
        area: area.trim().slice(0, 80),
        budget: Math.round(b),
        bhk,
        tenants,
        needs,
        moveBy,
        note: note.trim().slice(0, 200),
        consent,
        status: 'open',
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'demands', ref.id, 'private', 'contact'), {
        name: userProfile.name,
        phone: firebaseUser.phoneNumber ?? '',
      });
      await batch.commit();
      setDone(true);
      setArea(''); setBudget(''); setBhk(''); setTenants(''); setNeeds([]); setNote('');
      loadMine();
    } catch {
      setError(ta ? 'சேமிக்க முடியவில்லை, மீண்டும் முயற்சிக்கவும்' : "Couldn't save, please try again");
    } finally {
      setSaving(false);
    }
  };

  const close = async (d: Demand) => {
    await updateDoc(doc(db, 'demands', d.id), { status: 'closed', consent: false });
    loadMine();
  };

  if (loading || !firebaseUser) {
    return <div className="flex items-center justify-center min-h-screen"><LoadingSpinner size="lg" /></div>;
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <Navbar />
      <div className="px-4 pt-4">
        <Link href="/tenant" className="text-brand-500 text-sm font-medium flex items-center gap-1 mb-3">
          <ArrowLeft size={16} /> {ta ? 'வீடுகள்' : 'Houses'}
        </Link>
        <h1 className="text-xl font-bold text-gray-900">{ta ? 'உங்களுக்கு என்ன வீடு வேண்டும்?' : 'What house do you need?'}</h1>
        <p className="text-gray-500 text-sm mt-1 mb-4">
          {ta ? 'உங்கள் தேவையை போடுங்கள். பொருந்தும் வீடு இருந்தால் உங்களை அழைப்பார்கள்.' : "Post your need. People with a matching house will call you."}
        </p>

        {done && (
          <div className="bg-green-50 border border-green-200 text-green-800 text-sm rounded-xl px-4 py-3 mb-4 flex gap-2">
            <CheckCircle2 size={18} className="shrink-0" />
            {ta ? 'உங்கள் தேவை பதிவாகிவிட்டது.' : 'Your need is posted.'}
          </div>
        )}

        <div className="card p-4 space-y-4">
          <div>
            <p className="text-sm font-semibold text-gray-700 mb-2">{ta ? 'ஊர்' : 'Town'}</p>
            <div className="flex flex-wrap gap-2">
              {TOWNS.map((x) => (
                <button key={x.id} onClick={() => setTown(x.id)} className={chip(town === x.id)}>{ta ? x.ta : x.en}</button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold text-gray-700 mb-2">{ta ? 'பகுதி' : 'Area'}</p>
            <input
              value={area} onChange={(e) => setArea(e.target.value)} list="demand-areas" maxLength={80}
              placeholder={ta ? 'எ.கா. Vallam' : 'e.g. Vallam'}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
            />
            <datalist id="demand-areas">{AREAS[town].map((a) => <option key={a} value={a} />)}</datalist>
          </div>

          <div>
            <p className="text-sm font-semibold text-gray-700 mb-2">{ta ? 'மாத வாடகை பட்ஜெட் (₹, அதிகபட்சம்)' : 'Monthly rent budget (₹, max)'}</p>
            <input
              value={budget} onChange={(e) => setBudget(e.target.value.replace(/\D/g, ''))} inputMode="numeric"
              placeholder="8000" className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
            />
          </div>

          <div>
            <p className="text-sm font-semibold text-gray-700 mb-2">BHK</p>
            <div className="flex flex-wrap gap-2">
              {BHK_OPTIONS.map((o) => <button key={o.value} onClick={() => setBhk(o.value)} className={chip(bhk === o.value)}>{o.label[lang]}</button>)}
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold text-gray-700 mb-2">{ta ? 'யார் தங்குவார்கள்' : 'Who will stay'}</p>
            <div className="flex flex-wrap gap-2">
              {TENANT_OPTIONS.map((o) => <button key={o.value} onClick={() => setTenants(o.value)} className={chip(tenants === o.value)}>{o.label[lang]}</button>)}
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold text-gray-700 mb-2">{ta ? 'வசதிகள்' : 'Must have'}</p>
            <div className="flex flex-wrap gap-2">
              {NEED_OPTIONS.map((o) => <button key={o.value} onClick={() => toggleNeed(o.value)} className={chip(needs.includes(o.value))}>{o.label[lang]}</button>)}
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold text-gray-700 mb-2">{ta ? 'எப்போது குடிவர வேண்டும்' : 'When do you move'}</p>
            <div className="flex flex-wrap gap-2">
              {MOVE_OPTIONS.map((o) => <button key={o.value} onClick={() => setMoveBy(o.value)} className={chip(moveBy === o.value)}>{o.label[lang]}</button>)}
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold text-gray-700 mb-2">{ta ? 'வேறு ஏதாவது (விருப்பம்)' : 'Anything else (optional)'}</p>
            <textarea
              value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} rows={2}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-start gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
            <span>{ta ? 'வீடு உரிமையாளர்கள் மற்றும் தரகர்கள் என்னை அழைக்கலாம்' : 'House owners and mediators may call me'}</span>
          </label>

          {error && <p className="text-red-500 text-sm">{error}</p>}
          <button onClick={submit} disabled={saving} className="btn-primary">
            {saving ? '...' : ta ? 'தேவையை போடு' : 'Post my need'}
          </button>
        </div>

        {mine.length > 0 && (
          <div className="mt-6">
            <h2 className="font-bold text-gray-900 mb-2">{ta ? 'என் தேவைகள்' : 'My needs'}</h2>
            {mine.map((d) => (
              <div key={d.id} className="card p-3 mb-2 flex items-center justify-between gap-3">
                <div className="text-sm min-w-0">
                  <div className="font-semibold truncate">{labelOf(BHK_OPTIONS, d.bhk, lang)} · {d.area} · ₹{d.budget.toLocaleString('en-IN')}</div>
                  <div className="text-gray-500 text-xs">
                    {d.status === 'open' ? (ta ? 'திறந்துள்ளது' : 'Open') : (ta ? 'மூடப்பட்டது' : 'Closed')}
                  </div>
                </div>
                {d.status === 'open' && (
                  <button onClick={() => close(d)} className="text-xs border border-gray-300 rounded-full px-3 py-1 shrink-0">
                    {ta ? 'வீடு கிடைத்தது' : 'Found a house'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
