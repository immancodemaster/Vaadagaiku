'use client';

import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';

export interface ActivePass {
  id: string;
  contactsLeft: number;
  contactsLimit: number;
  expiresAt: number;
}

/** Live view of the tenant's usable pass (valid + contacts left), or null. */
export function usePass() {
  const { firebaseUser } = useAuth();
  const [pass, setPass] = useState<ActivePass | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseUser) { setPass(null); setLoading(false); return; }
    const q = query(collection(db, 'passes'), where('userId', '==', firebaseUser.uid));
    return onSnapshot(q, (snap) => {
      const now = Date.now();
      const usable = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as any) }))
        .filter((p) => p.status === 'active' && p.expiresAt?.toMillis() > now && p.contactsUsed < p.contactsLimit)
        .sort((a, b) => a.expiresAt.toMillis() - b.expiresAt.toMillis());
      const p = usable[0];
      setPass(p ? {
        id: p.id,
        contactsLeft: p.contactsLimit - p.contactsUsed,
        contactsLimit: p.contactsLimit,
        expiresAt: p.expiresAt.toMillis(),
      } : null);
      setLoading(false);
    }, () => setLoading(false));
  }, [firebaseUser]);

  return { pass, loading };
}
