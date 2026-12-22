'use client';
import Link from 'next/link';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { TOWNS, TownId } from '@/lib/areas';
import { BHK_OPTIONS, TENANT_OPTIONS, NEED_OPTIONS, MOVE_OPTIONS, labelOf, Demand } from '@/lib/demand';
import Navbar from '@/components/Navbar';
import LoadingSpinner from '@/components/LoadingSpinner';
import { Phone, Users } from 'lucide-react';

const chip = (on: boolean) =>
  `px-3 py-1.5 rounded-full border text-sm ${on ? 'bg-brand-500 border-brand-500 text-white' : 'bg-white border-gray-200 text-gray-700'}`;

function daysAgo(ts: any, ta: boolean): string {
  const s = ts?.seconds;
  if (!s) return '';
  const d = Math.floor((Date.now() / 1000 - s) / 86400);
  if (d <= 0) return ta ? 'இன்று' : 'Today';
  return ta ? `${d} நாள் முன்` : `${d} day${d === 1 ? '' : 's'} ago`;
}

export default function MediatorPage() {
  const { firebaseUser, userProfile, loading } = useAuth();
  const { lang } = useLanguage();
  const ta = lang === 'ta';
  const router = useRouter();
  const [list, setList] = useState<Demand[]>([]);
  const [busy, setBusy] = useState(true);
  const [town, setTown] = useState<TownId | ''>('');
  const [bhk, setBhk] = useState('');
  const [contacts, setContacts] = useState<Record<string, { name: string; phone: string }>>({});

  const allowed = userProfile?.role === 'mediator' || userProfile?.role === 'admin';

  useEffect(() => {
    if (loading) return;
    if (!firebaseUser) { router.replace('/login?role=mediator'); return; }
    if (userProfile && !allowed) router.replace(userProfile.role === 'lender' ? '/lender' : '/tenant');
  }, [loading, firebaseUser, userProfile, allowed, router]);

  useEffect(() => {
    if (!allowed) return;
    getDocs(query(collection(db, 'demands'), where('consent', '==', true), where('status', '==', 'open')))
      .then((snap) => {
        const l = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Demand));
        l.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
        setList(l);
      })
      .finally(() => setBusy(false));
  }, [allowed]);

  const showNumber = async (d: Demand) => {
    const snap = await getDoc(doc(db, 'demands', d.id, 'private', 'contact'));
    if (snap.exists()) setContacts((prev) => ({ ...prev, [d.id]: snap.data() as { name: string; phone: string } }));
  };

  if (loading || !allowed) {
    return <div className="flex items-center justify-center min-h-screen"><LoadingSpinner size="lg" /></div>;
  }

  const shown = list.filter((d) => (!town || d.town === town) && (!bhk || d.bhk === bhk));

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <Navbar />
      <div className="px-4 pt-4">
        <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <Users size={22} className="text-brand-500" /> {ta ? 'வீடு தேடுபவர்கள்' : 'Tenants looking for a house'}
        </h1>
        <p className="text-gray-500 text-sm mt-1 mb-3">
          {ta ? 'அழைக்க சம்மதித்த வாடகைதாரர்கள் மட்டும் இங்கே வருவார்கள்.' : 'Only tenants who agreed to be called are shown here.'}
        </p>

        <Link href="/lender" className="flex items-center justify-between bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 mb-3 text-sm text-amber-900">
          <span><b>{ta ? 'உங்க கிட்ட வீடு இருக்கா?' : 'Have a house to rent out?'}</b> {ta ? 'Fee-யோட list பண்ணுங்க' : 'List it with your fee'}</span>
          <span>→</span>
        </Link>

        <div className="flex flex-wrap gap-2 mb-2">
          <button onClick={() => setTown('')} className={chip(!town)}>{ta ? 'எல்லா ஊர்' : 'All towns'}</button>
          {TOWNS.map((x) => <button key={x.id} onClick={() => setTown(x.id)} className={chip(town === x.id)}>{ta ? x.ta : x.en}</button>)}
        </div>
        <div className="flex flex-wrap gap-2 mb-4">
          <button onClick={() => setBhk('')} className={chip(!bhk)}>{ta ? 'எல்லா BHK' : 'Any BHK'}</button>
          {BHK_OPTIONS.map((o) => <button key={o.value} onClick={() => setBhk(o.value)} className={chip(bhk === o.value)}>{o.label[lang]}</button>)}
        </div>

        {busy ? (
          <div className="flex justify-center py-10"><LoadingSpinner /></div>
        ) : shown.length === 0 ? (
          <p className="text-center text-gray-500 py-16">{ta ? 'இப்போது யாரும் இல்லை' : 'No one yet'}</p>
        ) : (
          <>
            <p className="text-gray-500 text-sm mb-3">{shown.length} {ta ? 'பேர்' : shown.length === 1 ? 'tenant' : 'tenants'}</p>
            {shown.map((d) => {
              const c = contacts[d.id];
              const digits = c?.phone.replace(/\D/g, '') ?? '';
              return (
                <div key={d.id} className="card p-4 mb-3">
                  <div className="flex justify-between gap-2">
                    <div className="font-bold text-gray-900">
                      {labelOf(BHK_OPTIONS, d.bhk, lang)} · ₹{d.budget.toLocaleString('en-IN')} {ta ? 'வரை' : 'max'}
                    </div>
                    <div className="text-xs text-gray-400 shrink-0">{daysAgo(d.createdAt, ta)}</div>
                  </div>
                  <div className="text-sm text-gray-700 mt-1">
                    {d.area}, {TOWNS.find((x) => x.id === d.town)?.[ta ? 'ta' : 'en']} · {labelOf(TENANT_OPTIONS, d.tenants, lang)}
                  </div>
                  <div className="text-sm text-gray-500 mt-1">
                    {ta ? 'குடிவர' : 'Moving'}: {labelOf(MOVE_OPTIONS, d.moveBy, lang)}
                  </div>
                  {d.needs?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {d.needs.map((n) => (
                        <span key={n} className="text-xs bg-gray-100 text-gray-700 rounded-full px-2 py-0.5">{labelOf(NEED_OPTIONS, n, lang)}</span>
                      ))}
                    </div>
                  )}
                  {d.note && <p className="text-sm text-gray-600 mt-2">“{d.note}”</p>}

                  {c ? (
                    <div className="mt-3 flex items-center gap-2">
                      <span className="text-sm font-semibold">{c.name}</span>
                      <a href={`tel:${c.phone}`} className="ml-auto text-sm border border-brand-500 text-brand-600 rounded-full px-3 py-1">{ta ? 'அழை' : 'Call'}</a>
                      <a href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer" className="text-sm bg-green-600 text-white rounded-full px-3 py-1">WhatsApp</a>
                    </div>
                  ) : (
                    <button onClick={() => showNumber(d)} className="mt-3 w-full flex items-center justify-center gap-2 text-sm border border-brand-500 text-brand-600 rounded-xl py-2">
                      <Phone size={16} /> {ta ? 'எண்ணை காட்டு' : 'Show number'}
                    </button>
                  )}
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
