'use client';

import { inTown, TownId } from '@/lib/areas';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection, query, where, onSnapshot, getDocs } from 'firebase/firestore';
import { loadUnlockedContacts } from '@/lib/contacts';
import { confirmPass } from '@/components/PaymentModal';
import { HOURLY_ENABLED } from '@/lib/features';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Property } from '@/types';
import AppTour from '@/components/AppTour';
import Navbar from '@/components/Navbar';
import FilterBar from '@/components/FilterBar';
import { EMPTY_DETAIL_FILTERS, DetailFilters, matchesDetails } from '@/lib/rentDetails';
import PropertyCard from '@/components/PropertyCard';
import PropertyDetailModal from '@/components/PropertyDetailModal';
import AddToHomeCard from '@/components/AddToHomeCard';
import LoadingSpinner from '@/components/LoadingSpinner';
import { Home, Megaphone } from 'lucide-react';
import Link from 'next/link';

interface UnlockedMap { [propertyId: string]: { phone: string; address: string }; }

export default function TenantPage() {
  const { firebaseUser, userProfile, loading: authLoading } = useAuth();
  const { t, lang } = useLanguage();
  const router = useRouter();
  const [tab, setTab]                   = useState<'properties' | 'venues'>('properties');
  const [properties, setProperties]     = useState<Property[]>([]);
  const [unlockedMap, setUnlockedMap]   = useState<UnlockedMap>({});
  const [savedIds, setSavedIds]         = useState<Set<string>>(new Set());
  const [likedIds, setLikedIds]         = useState<Set<string>>(new Set());
  const [loadingProps, setLoadingProps] = useState(true);
  const [selected, setSelected]         = useState<Property | null>(null);
  const [filters, setFilters] = useState({ town: '' as TownId | '', location: '', minRent: '', maxRent: '', propertyType: '' as '' | 'residential' | 'commercial' });

  const [detailFilters, setDetailFilters] = useState<DetailFilters>(EMPTY_DETAIL_FILTERS);
  const [poster, setPoster] = useState<'' | 'owner' | 'mediator'>('');

  useEffect(() => {
    // Guests may browse; they are asked to log in only when they contact an owner.
    // Admins may look at the tenant view too (no redirect, which used to loop with /lender).
    if (!authLoading && userProfile && userProfile.role !== 'tenant' && userProfile.role !== 'admin') router.replace(userProfile.role === 'mediator' ? '/mediator' : '/lender');
  }, [authLoading, firebaseUser, userProfile, router]);

  // If checkout redirected back here (instead of the popup), confirm the pass once.
  const [passNotice, setPassNotice] = useState('');
  useEffect(() => {
    const orderId = new URLSearchParams(window.location.search).get('order_id');
    if (!firebaseUser || !orderId) return;
    confirmPass(orderId, 4)
      .then((ok) => setPassNotice(ok ? t('pay_success') : t('pay_pending')))
      .catch(() => setPassNotice(t('pay_pending')))
      .finally(() => router.replace('/tenant'));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser]);

  useEffect(() => {
    if (!firebaseUser) return;
    const loadData = async () => {
      const [map, saveSnap, likeSnap] = await Promise.all([
        loadUnlockedContacts(firebaseUser.uid),
        getDocs(query(collection(db, 'saves'), where('userId', '==', firebaseUser.uid))),
        getDocs(query(collection(db, 'likes'), where('userId', '==', firebaseUser.uid))),
      ]);
      setUnlockedMap(map);
      setSavedIds(new Set(saveSnap.docs.map((d) => d.data().propertyId as string)));
      setLikedIds(new Set(likeSnap.docs.map((d) => d.data().propertyId as string)));
    };
    loadData();
  }, [firebaseUser]);

  useEffect(() => {
    const q = query(collection(db, 'properties'), where('available', '==', true));
    return onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Property));
      list.sort((a, b) => {
        if (b.featured !== a.featured) return b.featured ? 1 : -1;
        return ((b.createdAt as any)?.seconds ?? 0) - ((a.createdAt as any)?.seconds ?? 0);
      });
      setProperties(list);
      setLoadingProps(false);
    }, () => setLoadingProps(false));
  }, []);

  // Back from login (/tenant?open=<id>): reopen the listing they were looking at, once.
  const openedFromLink = useRef(false);
  useEffect(() => {
    if (openedFromLink.current || !properties.length) return;
    const id = new URLSearchParams(window.location.search).get('open');
    if (!id) return;
    openedFromLink.current = true;
    const p = properties.find((x) => x.id === id);
    // Clean the address first, so the details sheet's Back step sits on top of a plain /tenant.
    window.history.replaceState(null, '', '/tenant');
    if (p) setSelected(p);
  }, [properties]);

  const handleUnlock = (propertyId: string, phone: string, address: string) =>
    setUnlockedMap((prev) => ({ ...prev, [propertyId]: { phone, address } }));

  const handleSaveToggle = (propertyId: string, saved: boolean) =>
    setSavedIds((prev) => { const n = new Set(prev); saved ? n.add(propertyId) : n.delete(propertyId); return n; });

  const handleLikeToggle = (propertyId: string, liked: boolean) =>
    setLikedIds((prev) => { const n = new Set(prev); liked ? n.add(propertyId) : n.delete(propertyId); return n; });

  const filtered = properties.filter((p) => {
    const townMatch = inTown(p.location, filters.town);
    const locMatch  = !filters.location     || p.location.toLowerCase().includes(filters.location.toLowerCase());
    const minMatch  = !filters.minRent      || p.rent >= Number(filters.minRent);
    const maxMatch  = !filters.maxRent      || p.rent <= Number(filters.maxRent);
    const typeMatch = !filters.propertyType || p.propertyType === filters.propertyType;
    const posterMatch = !poster || (p.postedBy ?? 'owner') === poster;
    return townMatch && locMatch && minMatch && maxMatch && typeMatch && posterMatch && matchesDetails(p.details, detailFilters);
  });

  if (authLoading || loadingProps) {
    return <div className="flex items-center justify-center min-h-screen"><LoadingSpinner size="lg" /></div>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <AppTour role="tenant" />
      <AddToHomeCard />
      {passNotice && (
        <div className="mx-4 mt-3 bg-green-50 border border-green-200 text-green-800 text-sm rounded-xl px-4 py-2 flex justify-between gap-2">
          <span>{passNotice}</span>
          <button onClick={() => setPassNotice('')} className="text-green-600">✕</button>
        </div>
      )}

      {/* Tab toggle (only when hourly turfs are enabled) */}
      {HOURLY_ENABLED && (
      <div className="px-4 pt-3 pb-1">
        <div className="flex bg-brand-50 border border-brand-100 p-1 rounded-2xl">
          <button
            onClick={() => setTab('properties')}
            className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-colors ${
              tab === 'properties' ? 'bg-white text-brand-600 shadow-sm' : 'text-gray-500'
            }`}
          >
            {t('houses')}
          </button>
          <button
            onClick={() => { setTab('venues'); router.push('/tenant/hourly'); }}
            className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-colors ${
              tab === 'venues' ? 'bg-white text-brand-600 shadow-sm' : 'text-gray-500'
            }`}
          >
            {t('turfs')}
          </button>
        </div>
      </div>
      )}

      <FilterBar filters={filters} onChange={setFilters} details={detailFilters} onDetailsChange={setDetailFilters} />

      <div className="mx-4 mt-3 flex gap-2">
        {([['', lang === 'ta' ? 'எல்லாம்' : 'All'], ['owner', lang === 'ta' ? 'Owner நேரடி' : 'Owner direct'], ['mediator', 'Mediator']] as const).map(([v, label]) => (
          <button key={v} onClick={() => setPoster(v)}
            className={`px-3 py-1.5 rounded-full text-sm border ${poster === v ? 'bg-brand-600 border-brand-600 text-white' : 'bg-white border-gray-200 text-gray-600'}`}>
            {label}
          </button>
        ))}
      </div>

      <Link href="/tenant/demand" className="mx-4 mt-3 flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3">
        <Megaphone size={22} className="text-amber-600 shrink-0" />
        <span className="text-sm text-amber-900 leading-snug">
          <b>{lang === 'ta' ? 'விரும்பிய வீடு கிடைக்கலையா?' : "Can't find the right house?"}</b>{' '}
          {lang === 'ta' ? 'உங்கள் தேவையை போடுங்கள்' : 'Post what you need'} →
        </span>
      </Link>

      <div className="px-4 pt-4 pb-20">
        {filtered.length === 0 ? (
          <div className="text-center py-20">
            <Home size={48} className="text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">{t('no_properties')}</p>
            <p className="text-gray-400 text-sm mt-1">{t('adjust_filters')}</p>
          </div>
        ) : (
          <>
            <p className="text-gray-500 text-sm mb-4">
              {filtered.length} {filtered.length === 1 ? t('property_found') : t('properties_found')}
            </p>
            {filtered.map((p) => (
              <PropertyCard
                key={p.id} property={p}
                isSaved={savedIds.has(p.id)} isLiked={likedIds.has(p.id)}
                unlockedPhone={unlockedMap[p.id]?.phone}
                unlockedAddress={unlockedMap[p.id]?.address}
                onUnlock={(phone, address) => handleUnlock(p.id, phone, address)}
                onSaveToggle={(saved) => handleSaveToggle(p.id, saved)}
                onLikeToggle={(liked) => handleLikeToggle(p.id, liked)}
                onOpen={() => setSelected(p)}
              />
            ))}
          </>
        )}
      </div>

      {selected && (
        <PropertyDetailModal
          property={selected}
          isLiked={likedIds.has(selected.id)}
          isSaved={savedIds.has(selected.id)}
          unlockedPhone={unlockedMap[selected.id]?.phone}
          unlockedAddress={unlockedMap[selected.id]?.address}
          onClose={() => setSelected(null)}
          onUnlock={(phone, address) => handleUnlock(selected.id, phone, address)}
        />
      )}
    </div>
  );
}
