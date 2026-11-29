'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { collection, doc, onSnapshot, orderBy, query, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

type Status = 'new' | 'called' | 'listed' | 'not_interested';
interface HelpRequest {
  id: string;
  name: string;
  phone: string;
  area?: string;
  status: Status;
  createdAt?: { seconds: number };
}

const STATUS: Record<Status, { label: string; cls: string }> = {
  new:            { label: '🆕 New',            cls: 'bg-orange-100 text-orange-700' },
  called:         { label: '📞 Called',         cls: 'bg-blue-100 text-blue-700' },
  listed:         { label: '✅ Listed',         cls: 'bg-green-100 text-green-700' },
  not_interested: { label: '✖ Not interested',  cls: 'bg-gray-100 text-gray-500' },
};

/** Owners who asked "please list it for me". Call them, visit, then Add listing for owner. */
export default function AdminHelpRequests() {
  const router = useRouter();
  const [rows, setRows] = useState<HelpRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDone, setShowDone] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'helpRequests'), orderBy('createdAt', 'desc'));
    return onSnapshot(q,
      (snap) => { setRows(snap.docs.map((d) => ({ id: d.id, ...d.data() } as HelpRequest))); setLoading(false); },
      () => setLoading(false));
  }, []);

  const setStatus = (id: string, status: Status) => updateDoc(doc(db, 'helpRequests', id), { status });

  const open = rows.filter((r) => r.status === 'new' || r.status === 'called');
  const list = showDone ? rows : open;

  return (
    <div>
      <div className="flex items-center justify-between mb-4 gap-2">
        <h1 className="text-2xl font-bold text-gray-900">Help requests</h1>
        <span className="text-sm text-gray-500 bg-white border border-gray-200 rounded-xl px-3 py-1.5">{open.length} open</span>
      </div>
      <label className="flex items-center gap-2 text-sm text-gray-600 mb-4">
        <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} className="accent-orange-500" />
        Show finished requests
      </label>

      {loading ? (
        <div className="text-center py-10 text-gray-400">Loading...</div>
      ) : list.length === 0 ? (
        <div className="text-center py-10 text-gray-400">No requests</div>
      ) : (
        <div className="space-y-3">
          {list.map((r) => (
            <div key={r.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-gray-900">{r.name}</div>
                  <div className="text-sm text-gray-500">{r.area || '—'}</div>
                  <div className="text-xs text-gray-400 mt-0.5">
                    {r.createdAt ? new Date(r.createdAt.seconds * 1000).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : ''}
                  </div>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${STATUS[r.status]?.cls ?? ''}`}>{STATUS[r.status]?.label ?? r.status}</span>
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                <a href={`tel:${r.phone}`} onClick={() => r.status === 'new' && setStatus(r.id, 'called')}
                  className="px-3 py-2 rounded-xl text-sm font-bold bg-green-600 text-white">📞 {r.phone}</a>
                <button onClick={() => router.push('/lender/add-property')}
                  className="px-3 py-2 rounded-xl text-sm font-semibold bg-orange-50 text-orange-600 border border-orange-200">➕ Add listing</button>
                <select value={r.status} onChange={(e) => setStatus(r.id, e.target.value as Status)}
                  className="px-2 py-2 rounded-xl text-sm border border-gray-200 bg-white">
                  {(Object.keys(STATUS) as Status[]).map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
