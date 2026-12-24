'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, MapPin, X } from 'lucide-react';
import { Property, Visit } from '@/types';
import { compressImage } from '@/lib/media';
import {
  distanceMetres, FAR_METRES, loadVisits, MAX_VISIT_NOTE, MAX_VISIT_PHOTOS, saveVisit, visitDate, visitPhotoUrl,
} from '@/lib/visits';

function Sheet({ title, subtitle, onClose, children }: {
  title: string; subtitle: string; onClose: () => void; children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50" role="dialog" aria-modal="true" aria-label={title}>
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl max-h-[92vh] overflow-y-auto p-5">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900">{title}</h2>
            <p className="text-sm text-gray-500">{subtitle}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-2 bg-gray-100 rounded-full"><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Admin is at the house: GPS + 1-3 photos + note, then the listing gets the badge with today's date. */
export default function VerifyVisitForm({ property, adminUid, onClose, onSaved }: {
  property: Property; adminUid: string; onClose: () => void; onSaved: () => void;
}) {
  const [gps, setGps] = useState<{ lat: number; lng: number; accuracyM: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [photos, setPhotos] = useState<{ file: File; preview: string }[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const distanceM = gps && property.lat && property.lng
    ? distanceMetres(gps.lat, gps.lng, property.lat, property.lng) : undefined;

  const locate = () => {
    if (!navigator.geolocation) { setError('This device has no GPS.'); return; }
    setError(''); setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracyM: pos.coords.accuracy });
        setLocating(false);
      },
      () => { setError('Could not get GPS. Allow location and try again.'); setLocating(false); },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
    );
  };

  const addPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith('image/'))
      .slice(0, MAX_VISIT_PHOTOS - photos.length);
    if (inputRef.current) inputRef.current.value = '';
    if (!files.length) return;
    setError(''); setPreparing(true);
    const added: { file: File; preview: string }[] = [];
    for (let i = 0; i < files.length; i++) {
      try {
        const file = await compressImage(files[i]);
        added.push({ file, preview: URL.createObjectURL(file) });
      } catch { setError('A photo could not be read. Use JPG or PNG.'); }
    }
    setPhotos((p) => [...p, ...added]);
    setPreparing(false);
  };

  const save = async () => {
    if (!gps || !photos.length) return;
    setError(''); setSaving(true);
    try {
      await saveVisit({ propertyId: property.id, adminUid, ...gps, distanceM, note, photos: photos.map((p) => p.file) });
      onSaved();
    } catch (err: any) {
      setError(`Could not save, the listing is not changed. Try again. ${err?.code ? `(${err.code})` : ''}`);
      setSaving(false);
    }
  };

  return (
    <Sheet title="Visit check" subtitle={`${property.title} · ${property.location}`} onClose={() => { if (!saving) onClose(); }}>
      <div className="space-y-4">
        <div>
          <button type="button" onClick={locate} disabled={locating || saving}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-brand-200 bg-brand-50 text-brand-700 font-semibold text-sm disabled:opacity-60">
            <MapPin size={16} /> {locating ? 'Getting GPS…' : gps ? 'Get GPS again' : '1. Get GPS at the house'}
          </button>
          {gps && (
            <p className="text-xs text-gray-600 mt-2">
              ✅ GPS saved (accurate to about {Math.round(gps.accuracyM)} m)
              {distanceM !== undefined ? ` · ${distanceM} m from the listing's pin` : ' · the listing has no pin to compare'}
            </p>
          )}
          {distanceM !== undefined && distanceM > FAR_METRES && (
            <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mt-2">
              ⚠️ This is far from the listing&apos;s pin. Check that you are at the right house.
            </p>
          )}
        </div>

        <div>
          <p className="text-sm font-semibold text-gray-700 mb-2">2. Site photos (1 to {MAX_VISIT_PHOTOS})</p>
          <div className="grid grid-cols-3 gap-2">
            {photos.map((p, i) => (
              <div key={p.preview} className="relative aspect-square rounded-xl overflow-hidden bg-gray-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.preview} alt={`Site photo ${i + 1}`} className="w-full h-full object-cover" />
                <button type="button" disabled={saving} aria-label={`Remove photo ${i + 1}`}
                  onClick={() => setPhotos((all) => all.filter((_, j) => j !== i))}
                  className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1"><X size={12} /></button>
              </div>
            ))}
            {photos.length < MAX_VISIT_PHOTOS && (
              <button type="button" disabled={preparing || saving} onClick={() => inputRef.current?.click()}
                className="aspect-square border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center gap-1 text-gray-500">
                <Camera size={22} /><span className="text-xs">{preparing ? 'Wait…' : 'Take photo'}</span>
              </button>
            )}
          </div>
          <input ref={inputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={addPhotos} />
        </div>

        <div>
          <label htmlFor="visit-note" className="text-sm font-semibold text-gray-700 mb-2 block">3. Note (optional)</label>
          <textarea id="visit-note" value={note} maxLength={MAX_VISIT_NOTE} rows={3} disabled={saving}
            onChange={(e) => setNote(e.target.value)} className="input-field resize-none" />
        </div>

        <p className="text-xs text-gray-500">Only admins can see the GPS, photos and note. Tenants see only the badge and visit date.</p>
        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
        <button type="button" onClick={save} disabled={!gps || !photos.length || preparing || saving}
          className="btn-primary disabled:opacity-50">
          {saving ? 'Saving…' : '✅ Mark as verified'}
        </button>
      </div>
    </Sheet>
  );
}

function ProofPhoto({ path }: { path: string }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    visitPhotoUrl(path).then((u) => { if (live) setUrl(u); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [path]);
  if (failed) return <div className="aspect-square rounded-xl bg-gray-100 text-xs text-gray-500 flex items-center justify-center text-center">Photo not available</div>;
  if (!url) return <div className="aspect-square rounded-xl bg-gray-100 animate-pulse" />;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="Site photo" className="aspect-square w-full object-cover rounded-xl" />
    </a>
  );
}

/** Admin only: what was recorded on each visit to this listing. */
export function VisitProof({ property, onClose }: { property: Property; onClose: () => void }) {
  const [visits, setVisits] = useState<Visit[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    loadVisits(property.id).then((v) => { if (live) setVisits(v); }).catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, [property.id]);

  return (
    <Sheet title="Visit proof" subtitle={property.title} onClose={onClose}>
      {error ? <p className="text-sm text-red-600">Could not load the visits.</p>
        : !visits ? <p className="text-sm text-gray-500">Loading…</p>
        : !visits.length ? <p className="text-sm text-gray-500">No visits recorded.</p>
        : visits.map((v) => (
          <div key={v.id} className="border-t border-gray-100 py-4 first:border-0 first:pt-0">
            <p className="text-sm font-semibold text-gray-900">{visitDate(v.visitedAt, 'en')}</p>
            <a href={`https://maps.google.com/maps?q=${v.lat},${v.lng}`} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600">
              🗺 Open on map{v.distanceM !== undefined ? ` · ${v.distanceM} m from the listing's pin` : ''}
            </a>
            {v.note && <p className="text-sm text-gray-600 mt-1 whitespace-pre-wrap">{v.note}</p>}
            <div className="grid grid-cols-3 gap-2 mt-2">{v.photos.map((p) => <ProofPhoto key={p} path={p} />)}</div>
          </div>
        ))}
    </Sheet>
  );
}
