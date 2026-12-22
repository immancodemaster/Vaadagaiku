'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  deleteDoc,
  updateDoc,
} from 'firebase/firestore';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Property } from '@/types';
import { getContact, contactRef } from '@/lib/contacts';
import { HOURLY_ENABLED } from '@/lib/features';
import Navbar from '@/components/Navbar';
import PropertyCard from '@/components/PropertyCard';
import LoadingSpinner from '@/components/LoadingSpinner';
import OwnerHelpCard from '@/components/OwnerHelpCard';
import AppTour from '@/components/AppTour';
import { Plus, Trash2, Star, Home, Pencil } from 'lucide-react';

const byNewest = (a: Property, b: Property) =>
  ((b.createdAt as any)?.seconds ?? 0) - ((a.createdAt as any)?.seconds ?? 0);

export default function LenderPage() {
  const { firebaseUser, userProfile, loading: authLoading } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const [properties, setProperties] = useState<Property[]>([]);
  const [loadingProps, setLoadingProps] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !firebaseUser) router.replace('/login');
    if (!authLoading && userProfile && userProfile.role !== 'lender' && userProfile.role !== 'mediator') router.replace(userProfile.role === 'admin' ? '/admin' : '/tenant');
  }, [authLoading, firebaseUser, userProfile, router]);

  useEffect(() => {
    if (!firebaseUser) { setLoadingProps(false); return; }
    const q = query(
      collection(db, 'properties'),
      where('userId', '==', firebaseUser.uid)
    );
    const unsub = onSnapshot(q,
      (snap) => {
        const base = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Property));
        // Owner can read their own private contact; merge it in for display.
        Promise.all(base.map(async (p) => ({ ...p, ...(await getContact(p.id)) }))).then((withContact) => {
          setProperties(withContact.sort(byNewest));
        });
        const list = base;
        list.sort((a, b) => {
          const at = (a.createdAt as any)?.seconds ?? 0;
          const bt = (b.createdAt as any)?.seconds ?? 0;
          return bt - at;
        });
        setProperties(list);
        setLoadingProps(false);
      },
      () => setLoadingProps(false)
    );
    return unsub;
  }, [firebaseUser]);

  const handleDelete = async (id: string) => {
    if (!confirm(t('delete_confirm'))) return;
    setDeletingId(id);
    await deleteDoc(contactRef(id)).catch(() => {});
    await deleteDoc(doc(db, 'properties', id));
    setDeletingId(null);
  };

  const toggleAvailable = async (id: string, current: boolean) => {
    await updateDoc(doc(db, 'properties', id), { available: !current });
  };

  if (authLoading || loadingProps) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar showAdd onAdd={() => router.push('/lender/add-property')} />
      <AppTour role="lender" />

      {/* Houses / Turfs toggle */}
      {HOURLY_ENABLED && (
      <div className="px-4 pt-3 pb-1">
        <div className="flex bg-brand-50 border border-brand-100 p-1 rounded-2xl">
          <button
            className="flex-1 py-2 rounded-xl text-sm font-semibold bg-white text-brand-600 shadow-sm"
          >
            🏠 Houses
          </button>
          <button
            onClick={() => router.push('/lender/venues')}
            className="flex-1 py-2 rounded-xl text-sm font-semibold text-gray-500"
          >
            ⚽ Turfs & Stadiums
          </button>
        </div>
      </div>
      )}

      <div className="px-4 pt-4 pb-20">
        <h1 className="section-title mb-1">{t('my_listings')}</h1>
        <p className="text-gray-400 text-sm mb-5">{properties.length} {properties.length === 1 ? t('property_word') : t('properties_word')}</p>

        {userProfile?.role === 'mediator' ? (
          <button onClick={() => router.push('/mediator')} className="mb-5 w-full text-left bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-sm text-amber-900">
            ← Tenants looking for a house
          </button>
        ) : (
          <div className="mb-5"><OwnerHelpCard compact={properties.length > 0} /></div>
        )}

        {properties.length === 0 ? (
          <div className="text-center py-16">
            <Home size={48} className="text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">{t('no_listings')}</p>
            <p className="text-gray-400 text-sm mt-1 mb-6">{t('no_listings_desc')}</p>
            <button
              onClick={() => router.push('/lender/add-property')}
              className="inline-flex items-center gap-2 bg-brand-500 text-white px-5 py-2.5 rounded-xl font-semibold text-sm hover:bg-brand-600 transition-colors"
            >
              <Plus size={16} /> {t('add_property')}
            </button>
          </div>
        ) : (
          properties.map((p) => (
            <div key={p.id} className="mb-4">
              <PropertyCard property={p} isLender />
              {/* Lender action bar */}
              <div className="flex gap-2 mt-2 px-1">
                <button
                  onClick={() => router.push(`/lender/edit-property/${p.id}`)}
                  className="px-3 py-2 rounded-xl text-xs font-semibold bg-blue-50 text-blue-600 border border-blue-200 hover:bg-blue-100 transition-colors flex items-center gap-1"
                >
                  <Pencil size={13} /> {t('edit')}
                </button>
                <button
                  onClick={() => toggleAvailable(p.id, p.available)}
                  className={`flex-1 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                    p.available
                      ? 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100'
                      : 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100'
                  }`}
                >
                  {p.available ? t('available') : t('mark_occupied')}
                </button>
                {/* Featured is set by Vaadagaiku admins (later: paid Boost). */}
                {p.featured && (
                  <span className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold border bg-yellow-50 text-yellow-700 border-yellow-200">
                    <Star size={12} fill="currentColor" /> {t('featured')}
                  </span>
                )}
                <button
                  onClick={() => handleDelete(p.id)}
                  disabled={deletingId === p.id}
                  className="px-3 py-2 rounded-xl text-xs font-semibold bg-red-50 text-red-500 border border-red-200 hover:bg-red-100 transition-colors"
                >
                  {deletingId === p.id ? <LoadingSpinner size="sm" /> : <Trash2 size={14} />}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
