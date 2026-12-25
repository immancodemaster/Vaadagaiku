'use client';

import { useEffect, useState } from 'react';
import { db } from '@/lib/firebase';
import { collection, getDocs, doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { Property } from '@/types';
import { withPrivateLocation, contactRef } from '@/lib/contacts';
import { authedPost } from '@/lib/api';

type Filter = 'all' | 'verified' | 'unverified' | 'occupied' | 'location';

export default function AdminProperties() {
  const { firebaseUser } = useAuth();
  const router = useRouter();
  const [properties, setProperties] = useState<Property[]>([]);
  const [filter, setFilter]         = useState<Filter>('all');
  const [search, setSearch]         = useState('');
  const [loading, setLoading]       = useState(true);
  const [waLink, setWaLink]         = useState<{ url: string; phone: string; name: string; moved: boolean; role: string } | null>(null);
  const [waBusy, setWaBusy]         = useState<string | null>(null);

  const load = async () => {
    const snap = await getDocs(collection(db, 'properties'));
    const list = await withPrivateLocation(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Property)));
    list.sort((a, b) => ((b.createdAt as any)?.seconds ?? 0) - ((a.createdAt as any)?.seconds ?? 0));
    setProperties(list);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const verify = async (id: string, current: boolean) => {
    await updateDoc(doc(db, 'properties', id), {
      verified: !current,
      verifiedAt: !current ? serverTimestamp() : null,
      verifiedBy: !current ? (firebaseUser?.uid ?? '') : '',
    });
    setProperties((prev) => prev.map((p) => p.id === id ? { ...p, verified: !current } : p));
  };

  const toggleFeatured = async (id: string, current: boolean) => {
    await updateDoc(doc(db, 'properties', id), { featured: !current });
    setProperties((prev) => prev.map((p) => p.id === id ? { ...p, featured: !current } : p));
  };

  // Owner called to say the house is rented / free again (assisted listings are managed by admin).
  const toggleAvailable = async (id: string, current: boolean) => {
    await updateDoc(doc(db, 'properties', id), { available: !current });
    setProperties((prev) => prev.map((p) => p.id === id ? { ...p, available: !current } : p));
  };

  // One-time WhatsApp login link for the owner of an assisted listing (no SMS cost).
  // Moves the listing into the owner's own account so it shows on their page.
  const makeOwnerLink = async (p: Property) => {
    if (p.userId === firebaseUser?.uid &&
        !window.confirm(`Move "${p.title}" to the owner's own account and make a WhatsApp login link?`)) return;
    setWaBusy(p.id);
    try {
      const r = await authedPost<{ url: string; phone: string; name: string; moved: boolean; role: string }>('/api/login-link/create', { propertyId: p.id });
      setWaLink(r);
      if (r.moved) setProperties((prev) => prev.map((x) => x.id === p.id ? { ...x, userId: 'owner' } : x));
      navigator.clipboard?.writeText(r.url).catch(() => {});
    } catch (e: any) {
      window.alert(e?.message || 'Could not make the link');
    } finally {
      setWaBusy(null);
    }
  };

  const waMessage = (l: { url: string; name: string }) =>
    `Vanakkam ${l.name}! 🏠 Ungal veedu Vaadagaiku la list aagiduchu.\n` +
    `Intha link tap panni login pannunga (OTP vendam), ungal listing-a paakalaam, rent maathalaam, rent aanathum "Occupied" podalaam:\n${l.url}\n` +
    `(Link 7 naal valid, oru thadava mattum use aagum.)`;

  const remove = async (id: string, title: string) => {
    if (!window.confirm(`Delete "${title}"? This cannot be undone.`)) return;
    await deleteDoc(contactRef(id)).catch(() => {});
    await deleteDoc(doc(db, 'properties', id));
    setProperties((prev) => prev.filter((p) => p.id !== id));
  };

  const filtered = properties.filter((p) => {
    const matchSearch = !search || p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.location.toLowerCase().includes(search.toLowerCase()) ||
      p.lenderName?.toLowerCase().includes(search.toLowerCase());
    const matchFilter =
      filter === 'all'        ? true :
      filter === 'verified'   ? !!p.verified :
      filter === 'unverified' ? !p.verified :
      filter === 'occupied'   ? !p.available :
      filter === 'location'   ? !!(p.lat && p.lng) : true;
    return matchSearch && matchFilter;
  });

  const FILTERS: { key: Filter; label: string }[] = [
    { key: 'all',        label: `All (${properties.length})` },
    { key: 'verified',   label: `✅ Verified (${properties.filter((p) => p.verified).length})` },
    { key: 'unverified', label: `⏳ Unverified (${properties.filter((p) => !p.verified).length})` },
    { key: 'occupied',   label: `🏚 Occupied (${properties.filter((p) => !p.available).length})` },
    { key: 'location',   label: `📍 With Map (${properties.filter((p) => p.lat && p.lng).length})` },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-4 gap-2">
        <h1 className="text-2xl font-bold text-gray-900">Properties</h1>
        <button
          onClick={() => router.push('/lender/add-property')}
          className="bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold px-3 py-2 rounded-xl"
        >
          ➕ Add listing for owner
        </button>
      </div>

      {/* Search */}
      <input
        type="text"
        placeholder="Search by title, area, lender..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white"
      />

      {/* Filter pills */}
      <div className="flex gap-2 flex-wrap mb-4">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              filter === f.key ? 'bg-brand-500 text-white border-brand-500' : 'bg-white text-gray-600 border-gray-200'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-10 text-gray-400">Loading...</div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 font-medium">
                <tr>
                  <th className="text-left px-4 py-3">Property</th>
                  <th className="text-left px-4 py-3">Lender</th>
                  <th className="text-right px-4 py-3">Rent</th>
                  <th className="text-right px-4 py-3">Views</th>
                  <th className="text-right px-4 py-3">👍</th>
                  <th className="text-center px-4 py-3">Status</th>
                  <th className="text-center px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id} className="border-t border-gray-50 hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-10 h-10 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
                          {p.videoUrl ? (
                            <video src={p.videoUrl} className="w-full h-full object-cover" muted preload="metadata" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-gray-300 text-lg">🏠</div>
                          )}
                        </div>
                        <div>
                          <div className="font-medium text-gray-900 line-clamp-1">{p.title}</div>
                          <div className="text-xs text-gray-400 flex items-center gap-1">
                            📍 {p.location}
                            {p.lat && p.lng && <span className="text-green-500 font-bold">·GPS</span>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      {p.lenderName}
                      {(p as any).assisted && <div className="text-[10px] text-green-600 font-semibold">🤝 Assisted</div>}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-brand-600">₹{p.rent?.toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3 text-right text-gray-500">{p.views ?? 0}</td>
                    <td className="px-4 py-3 text-right text-gray-500">{p.likesCount ?? 0}</td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex flex-col items-center gap-1">
                        {p.verified ? (
                          <span className="bg-teal-100 text-teal-700 text-xs px-2 py-0.5 rounded-full font-semibold">✅ Verified</span>
                        ) : (
                          <span className="bg-gray-100 text-gray-500 text-xs px-2 py-0.5 rounded-full">⏳ Unverified</span>
                        )}
                        {!p.available && (
                          <span className="bg-red-100 text-red-600 text-xs px-2 py-0.5 rounded-full">🏚 Occupied</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => verify(p.id, !!p.verified)}
                          className={`px-2 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                            p.verified
                              ? 'bg-gray-100 text-gray-600 border-gray-200 hover:bg-red-50 hover:text-red-600'
                              : 'bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100'
                          }`}
                        >
                          {p.verified ? 'Unverify' : '✅ Verify'}
                        </button>
                        <button
                          onClick={() => toggleFeatured(p.id, !!p.featured)}
                          className={`px-2 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                            p.featured
                              ? 'bg-yellow-50 text-yellow-700 border-yellow-200 hover:bg-yellow-100'
                              : 'bg-gray-100 text-gray-500 border-gray-200 hover:bg-yellow-50'
                          }`}
                        >
                          {p.featured ? '⭐ Featured' : '☆ Feature'}
                        </button>
                        <button
                          onClick={() => toggleAvailable(p.id, p.available !== false)}
                          className="px-2 py-1 rounded-lg text-xs font-semibold border bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                        >
                          {p.available !== false ? '🏚 Occupied' : '✅ Available'}
                        </button>
                        {p.userId === firebaseUser?.uid && (
                          <button
                            onClick={() => router.push(`/lender/edit-property/${p.id}`)}
                            className="px-2 py-1 rounded-lg text-xs font-semibold border bg-blue-50 text-blue-600 border-blue-200 hover:bg-blue-100"
                          >
                            ✏️
                          </button>
                        )}
                        {(p as any).assisted && (
                          <button
                            onClick={() => makeOwnerLink(p)}
                            disabled={waBusy === p.id}
                            title="WhatsApp login link for the owner"
                            className="px-2 py-1 rounded-lg text-xs font-semibold border bg-green-50 text-green-700 border-green-200 hover:bg-green-100 disabled:opacity-50"
                          >
                            {waBusy === p.id ? '…' : '💬 Link'}
                          </button>
                        )}
                        <button
                          onClick={() => remove(p.id, p.title)}
                          className="px-2 py-1 rounded-lg text-xs font-semibold border bg-red-50 text-red-600 border-red-200 hover:bg-red-100"
                        >
                          🗑
                        </button>
                        {p.lat && p.lng && (
                          <a
                            href={`https://maps.google.com/maps?q=${p.lat},${p.lng}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2 py-1 rounded-lg text-xs font-semibold border bg-blue-50 text-blue-600 border-blue-200 hover:bg-blue-100"
                          >
                            🗺
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr><td colSpan={7} className="text-center py-10 text-gray-400">No properties found</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {waLink && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[min(28rem,calc(100%-2rem))] bg-white rounded-2xl shadow-xl border border-gray-200 p-4">
          <div className="flex justify-between items-start mb-2">
            <p className="font-semibold text-gray-900 text-sm">Login link for {waLink.name} (+91 {waLink.phone})</p>
            <button onClick={() => setWaLink(null)} className="text-gray-400 hover:text-gray-600 text-sm">✕</button>
          </div>
          <p className="text-xs text-gray-500 mb-1">Copied. One use, valid 7 days.{waLink.moved ? ' Listing moved to the owner account.' : ''}</p>
          {waLink.role !== 'lender' && (
            <p className="text-xs text-amber-700 mb-1">This number already has a {waLink.role} account; the link opens that account.</p>
          )}
          <p className="text-xs text-gray-700 break-all bg-gray-50 rounded-lg p-2 mb-3">{waLink.url}</p>
          <a
            href={`https://wa.me/91${waLink.phone}?text=${encodeURIComponent(waMessage(waLink))}`}
            target="_blank"
            rel="noreferrer"
            className="block text-center w-full py-2.5 rounded-xl font-semibold text-white bg-[#25D366] hover:bg-[#1ebe5b] text-sm"
          >
            💬 Send on WhatsApp
          </a>
        </div>
      )}
    </div>
  );
}
