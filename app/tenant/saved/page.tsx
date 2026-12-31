'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Property } from '@/types';
import { loadUnlockedContacts } from '@/lib/contacts';
import LoadingSpinner from '@/components/LoadingSpinner';
import PropertyDetailModal from '@/components/PropertyDetailModal';
import { PosterBadge } from '@/components/MediatorFeeField';
import { ArrowLeft, MapPin } from 'lucide-react';

type Tab = 'saved' | 'liked';

interface EnrichedProperty extends Property {
  isLiked: boolean;
  isSaved: boolean;
}

export default function SavedPage() {
  const { firebaseUser, loading: authLoading } = useAuth();
  const { t, lang } = useLanguage();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('saved');
  const [savedProps, setSavedProps]   = useState<EnrichedProperty[]>([]);
  const [likedProps, setLikedProps]   = useState<EnrichedProperty[]>([]);
  const [loading, setLoading]         = useState(true);
  const [selected, setSelected]       = useState<EnrichedProperty | null>(null);
  const [unlockedMap, setUnlockedMap] = useState<Record<string, { phone: string; address: string }>>({});

  useEffect(() => {
    if (!authLoading && !firebaseUser) router.replace('/login?role=tenant&next=/tenant/saved');
  }, [authLoading, firebaseUser, router]);

  useEffect(() => {
    if (!firebaseUser) return;
    const load = async () => {
      const [saveSnap, likeSnap, unlocked] = await Promise.all([
        getDocs(query(collection(db, 'saves'), where('userId', '==', firebaseUser.uid))),
        getDocs(query(collection(db, 'likes'), where('userId', '==', firebaseUser.uid))),
        loadUnlockedContacts(firebaseUser.uid),
      ]);

      const savedPropIds = saveSnap.docs.map((d) => d.data().propertyId as string);
      const likedPropIds = likeSnap.docs.map((d) => d.data().propertyId as string);
      const allIds = Array.from(new Set(savedPropIds.concat(likedPropIds)));

      // Load property docs
      const propMap: Record<string, Property> = {};
      await Promise.all(
        allIds.map(async (id) => {
          const snap = await getDoc(doc(db, 'properties', id));
          if (snap.exists()) propMap[id] = { id: snap.id, ...snap.data() } as Property;
        })
      );

      // Load unlocked contacts (private subcollection, readable after unlock)
      setUnlockedMap(unlocked);

      setSavedProps(savedPropIds.filter((id) => propMap[id]).map((id) => ({ ...propMap[id], isSaved: true, isLiked: likedPropIds.includes(id) })));
      setLikedProps(likedPropIds.filter((id) => propMap[id]).map((id) => ({ ...propMap[id], isLiked: true, isSaved: savedPropIds.includes(id) })));
      setLoading(false);
    };
    load();
  }, [firebaseUser]);

  const handleSaveToggle = (p: EnrichedProperty, saved: boolean) => {
    const updated = { ...p, isSaved: saved };
    setSelected((cur) => (cur?.id === p.id ? updated : cur));
    setSavedProps((prev) => (saved ? [updated, ...prev.filter((x) => x.id !== p.id)] : prev.filter((x) => x.id !== p.id)));
    setLikedProps((prev) => prev.map((x) => (x.id === p.id ? updated : x)));
  };

  const list = tab === 'saved' ? savedProps : likedProps;

  if (authLoading || loading) {
    return <div className="flex items-center justify-center min-h-screen"><LoadingSpinner size="lg" /></div>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-4 pt-12 pb-0 sticky top-0 z-40">
        <div className="flex items-center gap-3 mb-3">
          <button onClick={() => router.back()} className="p-2 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700">
            <ArrowLeft size={18} />
          </button>
          <h1 className="text-gray-900 font-bold text-lg">{t('my_lists')}</h1>
        </div>
        {/* Tabs */}
        <div className="flex">
          <button
            onClick={() => setTab('saved')}
            className={`flex-1 py-2.5 text-sm font-semibold transition-colors ${
              tab === 'saved' ? 'text-brand-600 border-b-2 border-brand-500' : 'text-gray-500'
            }`}
          >
            {t('saved_tab')} ({savedProps.length})
          </button>
          {/* Like was replaced by Save; people who liked homes before can still find them here. */}
          {likedProps.length > 0 && (
          <button
            onClick={() => setTab('liked')}
            className={`flex-1 py-2.5 text-sm font-semibold transition-colors ${
              tab === 'liked' ? 'text-brand-600 border-b-2 border-brand-500' : 'text-gray-500'
            }`}
          >
            {t('liked_tab')} ({likedProps.length})
          </button>
          )}
        </div>
      </div>

      <div className="px-4 py-4 pb-20">
        {list.length === 0 ? (
          <div className="text-center py-24">
            <p className="text-4xl mb-3">{tab === 'saved' ? '❤️' : '👍'}</p>
            <p className="text-gray-500 font-medium">{tab === 'saved' ? t('no_saved') : t('no_liked')}</p>
            <p className="text-gray-400 text-sm mt-1">{tab === 'saved' ? t('browse_save') : t('browse_like')}</p>
            <button onClick={() => router.push('/tenant')} className="mt-4 text-brand-500 text-sm font-semibold">
              {t('browse_listings')}
            </button>
          </div>
        ) : (
          list.map((p) => (
            <button
              key={p.id}
              onClick={() => setSelected(p)}
              className="w-full text-left bg-white rounded-2xl border border-gray-100 shadow-sm mb-3 overflow-hidden active:opacity-80 transition-opacity"
            >
              {/* Occupied banner */}
              {!p.available && (
                <div className="bg-red-500 text-white text-xs font-bold px-4 py-1.5 flex items-center gap-2">
                  <span>🏠</span> {t('property_occupied')}
                </div>
              )}

              <div className="flex gap-3 p-3">
                {/* Thumbnail */}
                <div className="w-24 h-20 bg-gray-200 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center">
                  {p.photos?.length ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.photos[0]} alt={p.title} loading="lazy" className="w-full h-full object-cover" />
                  ) : p.videoUrl ? (
                    <video src={p.videoUrl} className="w-full h-full object-cover" muted playsInline preload="metadata" />
                  ) : (
                    <span className="text-gray-400 text-2xl">🏠</span>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-1">
                    <p className="font-bold text-gray-900 text-sm leading-tight line-clamp-1 min-w-0">{p.title}</p>
                    <p className="text-brand-500 font-bold text-sm whitespace-nowrap">₹{p.rent.toLocaleString('en-IN')}</p>
                  </div>
                  <div className="flex items-center gap-1 text-gray-500 text-xs mt-1">
                    <MapPin size={11} />
                    <span className="truncate">{p.location}</span>
                  </div>
                  <div className="mt-2"><PosterBadge postedBy={p.postedBy} fee={p.mediatorFee} lang={lang} /></div>
                </div>
              </div>
            </button>
          ))
        )}
      </div>

      {selected && (
        <PropertyDetailModal
          property={selected}
          isSaved={selected.isSaved}
          unlockedPhone={unlockedMap[selected.id]?.phone}
          unlockedAddress={unlockedMap[selected.id]?.address}
          onClose={() => setSelected(null)}
          onSaveToggle={(saved) => handleSaveToggle(selected, saved)}
          onUnlock={(phone, address) => {
            setUnlockedMap((prev) => ({ ...prev, [selected.id]: { phone, address } }));
          }}
        />
      )}
    </div>
  );
}
