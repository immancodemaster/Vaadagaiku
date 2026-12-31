'use client';

import { useState, useRef, useEffect } from 'react';
import AreaPicker from '@/components/AreaPicker';
import MapLinkInput from '@/components/MapLinkInput';
import { useRouter, useParams } from 'next/navigation';
import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc, serverTimestamp, deleteField } from 'firebase/firestore';
import { compressVideo, videoDuration, MAX_VIDEO_SECONDS } from '@/lib/compressVideo';
import { uploadToStorage, uploadPhotos, videoFrame, PhotoItem } from '@/lib/media';
import PhotoPicker from '@/components/PhotoPicker';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import MediatorFeeField from '@/components/MediatorFeeField';
import RentDetailsPicker from '@/components/RentDetailsPicker';
import { RentDetails, cleanDetails } from '@/lib/rentDetails';
import LoadingSpinner from '@/components/LoadingSpinner';
import { ArrowLeft, Video, X, CheckCircle, Save, Home, Building2 } from 'lucide-react';
import { Property, PropertyType } from '@/types';
import { getContact, saveContact } from '@/lib/contacts';

export default function EditPropertyPage() {
  const { id } = useParams<{ id: string }>();
  const { firebaseUser, userProfile } = useAuth();
  const { t, lang } = useLanguage();
  const ta = lang === 'ta';
  const [videoError, setVideoError] = useState('');
  const [photoUp, setPhotoUp] = useState<{ done: number; total: number } | null>(null);
  const router = useRouter();

  const [propertyType, setPropertyType] = useState<PropertyType>('residential');
  const [details, setDetails] = useState<RentDetails>({});
  const [isMediatorListing, setIsMediatorListing] = useState(false);
  const [fee, setFee] = useState('');
  const [form, setForm] = useState({
    title: '',
    description: '',
    rent: '',
    location: '',
    address: '',
    phone: '',
  });
  const [existingVideoUrl, setExistingVideoUrl] = useState('');
  const [newVideoFile, setNewVideoFile] = useState<File | null>(null);
  const [newVideoPreview, setNewVideoPreview] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [compressing, setCompressing] = useState(false);
  const [compressPct, setCompressPct] = useState(0);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [hadPhotos, setHadPhotos] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [locLoading, setLocLoading] = useState(false);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const captureLocation = () => {
    if (!navigator.geolocation) { setError(t('geo_unsupported')); return; }
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setLat(pos.coords.latitude); setLng(pos.coords.longitude); setLocLoading(false); },
      () => { setError(t('location_denied')); setLocLoading(false); }
    );
  };

  const update = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }));

  useEffect(() => {
    if (!id || !firebaseUser) return;
    const load = async () => {
      const snap = await getDoc(doc(db, 'properties', id));
      if (!snap.exists() || snap.data().userId !== firebaseUser.uid) {
        router.replace('/lender');
        return;
      }
      const data = snap.data() as Property;
      const contact = await getContact(id);
      setPropertyType(data.propertyType ?? 'residential');
      setDetails(data.details ?? {});
      setIsMediatorListing(data.postedBy === 'mediator');
      setFee(data.mediatorFee ?? '');
      setForm({
        title: data.title,
        description: data.description ?? '',
        rent: String(data.rent),
        location: data.location,
        // Old listings may still have phone/address on the public doc (pre-migration).
        address: contact?.address ?? data.address ?? '',
        phone: contact?.phone ?? data.phone ?? '',
      });
      setExistingVideoUrl(data.videoUrl ?? '');
      setPhotos((data.photos ?? []).map((url) => ({ url, preview: url })));
      setHadPhotos(!!data.photos?.length);
      // GPS now lives in the private contact; old listings may still have it on the public doc.
      const gLat = contact?.lat ?? data.lat, gLng = contact?.lng ?? data.lng;
      if (gLat && gLng) { setLat(gLat); setLng(gLng); }
      setLoading(false);
    };
    load();
  }, [id, firebaseUser, router]);

  const handleVideoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 100 * 1024 * 1024) {
      setVideoError(t('video_too_big'));
      if (videoInputRef.current) videoInputRef.current.value = '';
      return;
    }
    if ((await videoDuration(file)) > MAX_VIDEO_SECONDS + 1) {
      setVideoError(t('video_too_long') + (ta ? '. வேறு வீடியோவை தேர்ந்தெடுங்கள்.' : '. Please pick a shorter video.'));
      if (videoInputRef.current) videoInputRef.current.value = '';
      return;
    }
    setVideoError('');
    setCompressing(true); setCompressPct(0);
    let out = file;
    try { out = await compressVideo(file, setCompressPct); } catch { /* fallback: original file */ }
    setNewVideoFile(out);
    setNewVideoPreview(URL.createObjectURL(out));
    // No photos yet: use a frame from the video as the cover picture (owner can remove it).
    const cover = await videoFrame(out).catch(() => null);
    if (cover) setPhotos((p) => (p.length ? p : [{ file: cover, preview: URL.createObjectURL(cover) }]));
    setCompressing(false);
  };

  const clearNewVideo = () => {
    setNewVideoFile(null);
    setNewVideoPreview(null);
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  const validate = () => {
    if (!form.title.trim()) return t('property_title');
    if (!form.rent || Number(form.rent) <= 0) return t('monthly_rent');
    if (!form.location.trim()) return t('location_area');
    if (!form.address.trim()) return t('full_address');
    if (!form.phone.trim() || form.phone.length < 10) return t('valid_phone');
    return null;
  };

  const handleSubmit = async () => {
    const err = validate();
    if (err) { setError(err); return; }
    if (!firebaseUser) { router.replace('/login'); return; }

    setError('');
    setSaving(true);
    let videoUrl = existingVideoUrl;

    try {
      if (newVideoFile) {
        setUploading(true);
        videoUrl = await uploadToStorage(`properties/${firebaseUser.uid}/${Date.now()}_video.mp4`, newVideoFile, setUploadProgress);
        setUploading(false);
      }
      const photoUrls = await uploadPhotos(firebaseUser.uid, photos, (done, total) => setPhotoUp({ done, total }));

      await updateDoc(doc(db, 'properties', id), {
        propertyType,
        title: form.title.trim(),
        description: form.description.trim(),
        rent: Number(form.rent),
        location: form.location.trim(),
        ...(isMediatorListing ? { mediatorFee: (fee.trim() || '1 month rent').slice(0, 60) } : {}),
        ...(() => { const d = cleanDetails(details, propertyType); return { details: Object.keys(d).length ? d : deleteField() }; })(),
        videoUrl,
        ...(photoUrls.length ? { photos: photoUrls } : hadPhotos ? { photos: deleteField() } : {}),
        // Remove any legacy public GPS; it is saved in the private contact below.
        lat: deleteField(),
        lng: deleteField(),
        updatedAt: serverTimestamp(),
      });
      await saveContact(id, {
        phone: form.phone.trim(),
        address: form.address.trim(),
        ownerName: userProfile?.name ?? '',
        ...(lat !== null && lng !== null ? { lat, lng } : {}),
      });

      setSuccess(true);
      setTimeout(() => router.replace(userProfile?.role === 'admin' ? '/admin/properties' : '/lender'), 1200);
    } catch (err: any) {
      setError((ta ? 'சேமிக்க முடியவில்லை. நெட் சரிபார்த்து மீண்டும் முயற்சிக்கவும். ' : 'Could not save. Check your internet and try again. ') + (err?.code ? `(${err.code})` : ''));
      setSaving(false); setUploading(false); setPhotoUp(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen text-center px-6">
        <CheckCircle size={56} className="text-green-500 mb-4" />
        <h2 className="text-xl font-bold text-gray-900">{t('changes_saved')}</h2>
        <p className="text-gray-500 mt-2">{t('redirecting')}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-100 px-4 pt-12 pb-4 sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="p-2 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700">
            <ArrowLeft size={18} />
          </button>
          <h1 className="text-gray-900 font-bold text-lg">{t('edit_property_title')}</h1>
        </div>
      </div>

      <div className="px-4 py-6 space-y-4">

        {/* Property Type */}
        <div className="card p-4">
          <label className="label mb-3 block">{t('property_purpose')}</label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setPropertyType('residential')}
              className={`flex flex-col items-center py-4 rounded-2xl border-2 transition-all gap-2 ${
                propertyType === 'residential'
                  ? 'border-brand-500 bg-brand-50 text-brand-600'
                  : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'
              }`}
            >
              <Home size={28} />
              <span className="font-semibold text-sm">{t('residential_label')}</span>
              <span className="text-xs text-gray-400 text-center">{t('residential_desc')}</span>
            </button>

            <button
              type="button"
              onClick={() => setPropertyType('commercial')}
              className={`flex flex-col items-center py-4 rounded-2xl border-2 transition-all gap-2 ${
                propertyType === 'commercial'
                  ? 'border-brand-500 bg-brand-50 text-brand-600'
                  : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'
              }`}
            >
              <Building2 size={28} />
              <span className="font-semibold text-sm">{t('commercial_label')}</span>
              <span className="text-xs text-gray-400 text-center">{t('commercial_desc')}</span>
            </button>
          </div>
        </div>

        {/* Photos */}
        <div className="card p-4">
          <label className="label mb-2 block">{t('property_photos')}</label>
          <PhotoPicker value={photos} onChange={setPhotos} onBusy={setPhotoBusy} />
        </div>

        {/* Video */}
        <div className="card p-4">
          <label className="label">{t('property_video')}</label>
          {!newVideoPreview && existingVideoUrl && (
            <div className="mb-3">
              <video src={existingVideoUrl} controls className="w-full rounded-xl max-h-48 object-cover" />
              <p className="text-xs text-gray-400 mt-1 text-center">{t('current_video')}</p>
            </div>
          )}
          {compressing ? (
            <div className="bg-brand-50 border border-brand-200 rounded-xl px-4 py-4 flex items-center gap-3">
              <LoadingSpinner size="sm" />
              <span className="text-brand-700 text-sm font-medium">{t('optimizing_video')} {compressPct > 0 ? `${compressPct}%` : ''}</span>
            </div>
          ) : newVideoPreview ? (
            <div className="relative rounded-xl overflow-hidden mb-2">
              <video src={newVideoPreview} controls className="w-full rounded-xl max-h-48 object-cover" />
              <button onClick={clearNewVideo} className="absolute top-2 right-2 bg-black/60 text-white rounded-full p-1">
                <X size={14} />
              </button>
              <div className="absolute bottom-2 left-2 bg-brand-500 text-white text-xs px-2 py-0.5 rounded-full">{t('new_video')}</div>
            </div>
          ) : (
            <button
              onClick={() => videoInputRef.current?.click()}
              className="w-full border-2 border-dashed border-gray-300 rounded-xl py-4 flex items-center justify-center gap-2 text-gray-400 hover:border-brand-400 hover:text-brand-400 transition-colors text-sm"
            >
              <Video size={18} />
              {existingVideoUrl ? t('replace_video') : t('upload_video')}
            </button>
          )}
          <input ref={videoInputRef} type="file" accept="video/*" className="hidden" onChange={handleVideoSelect} />
          {videoError && <p className="text-sm text-red-600 mt-2">{videoError}</p>}
          {uploading && (
            <div className="mt-2">
              <div className="flex justify-between text-xs text-gray-500 mb-1">
                <span>{t('uploading')}...</span><span>{uploadProgress}%</span>
              </div>
              <div className="bg-gray-200 rounded-full h-1.5">
                <div className="bg-brand-500 h-1.5 rounded-full transition-all" style={{ width: `${uploadProgress}%` }} />
              </div>
            </div>
          )}
        </div>

        {/* Location */}
        <div className="card p-4">
          <label className="label mb-2 block">{t('property_location')} <span className="text-gray-400 text-xs font-normal">{t('location_optional')}</span></label>
          {lat && lng ? (
            <div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-xl px-4 py-3">
              <div>
                <p className="text-green-700 font-semibold text-sm">{t('location_saved')}</p>
                <p className="text-green-600 text-xs">{lat.toFixed(5)}°N, {lng.toFixed(5)}°E</p>
              </div>
              <button onClick={() => { setLat(null); setLng(null); }} className="text-red-400 text-xs">{t('location_remove')}</button>
            </div>
          ) : (
            <button
              type="button"
              onClick={captureLocation}
              disabled={locLoading}
              className="w-full border-2 border-dashed border-gray-300 rounded-xl py-4 flex items-center justify-center gap-2 text-gray-500 hover:border-brand-400 hover:text-brand-500 transition-colors text-sm font-medium"
            >
              {locLoading ? t('getting_location') : t('use_my_location')}
            </button>
          )}
          {!(lat && lng) && <MapLinkInput onResolved={(la, ln) => { setLat(la); setLng(ln); setError(''); }} />}
        </div>

        {/* Details */}
        <div className="card p-4 space-y-4">
          <div>
            <label className="label">{t('property_title')}</label>
            <input type="text" value={form.title} onChange={(e) => update('title', e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label">{t('description')}</label>
            <textarea value={form.description} onChange={(e) => update('description', e.target.value)} rows={3} className="input-field resize-none" />
          </div>
          <div>
            <label className="label">{t('monthly_rent')}</label>
            <input type="number" inputMode="numeric" value={form.rent} onChange={(e) => update('rent', e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label">{t('location_area')}</label>
            <AreaPicker value={form.location} onChange={(v) => update('location', v)} />
          </div>
          {isMediatorListing && <MediatorFeeField value={fee} onChange={setFee} />}
          <RentDetailsPicker value={details} onChange={setDetails} propertyType={propertyType} />
          <div>
            <label className="label">{t('full_address')} <span className="text-gray-400 text-xs font-normal">{t('full_address_hint')}</span></label>
            <textarea value={form.address} onChange={(e) => update('address', e.target.value)} rows={2} className="input-field resize-none" />
          </div>
          <div>
            <label className="label">{t('contact_phone')} <span className="text-gray-400 text-xs font-normal">{t('contact_phone_hint')}</span></label>
            <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden bg-white focus-within:ring-2 focus-within:ring-brand-400">
              <span className="px-3 py-3 text-gray-500 bg-gray-50 border-r border-gray-200 font-medium text-sm">+91</span>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={form.phone}
                onChange={(e) => update('phone', e.target.value.replace(/\D/g, ''))}
                className="flex-1 min-w-0 px-3 py-3 focus:outline-none text-gray-900"
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-600 text-sm">{error}</div>
        )}

        {(compressing || photoBusy) && !saving && (
          <p className="text-sm text-brand-700 text-center">
            {ta ? 'புகைப்படம்/வீடியோ தயாராகிறது, கொஞ்சம் காத்திருங்கள்…' : 'Getting your photos/video ready, please wait…'}
          </p>
        )}
        <button onClick={handleSubmit} disabled={saving || compressing || photoBusy} className="btn-primary flex items-center justify-center gap-2 disabled:opacity-60">
          {saving
            ? <><LoadingSpinner size="sm" /> {uploading
                ? (ta ? `வீடியோ பதிவேற்றம் ${uploadProgress}%…` : `Uploading video ${uploadProgress}%…`)
                : photoUp && photoUp.done < photoUp.total
                  ? (ta ? `புகைப்படம் ${photoUp.done + 1}/${photoUp.total} பதிவேற்றுகிறோம்…` : `Uploading photo ${photoUp.done + 1} of ${photoUp.total}…`)
                  : t('saving')}</>
            : <><Save size={16} /> {t('save_changes')}</>
          }
        </button>

        <div className="h-8" />
      </div>
    </div>
  );
}
