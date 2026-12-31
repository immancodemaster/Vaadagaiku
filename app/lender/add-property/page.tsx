'use client';

import Link from 'next/link';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection, doc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { contactRef } from '@/lib/contacts';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import MediatorFeeField from '@/components/MediatorFeeField';
import RentDetailsPicker from '@/components/RentDetailsPicker';
import { RentDetails, cleanDetails } from '@/lib/rentDetails';
import LoadingSpinner from '@/components/LoadingSpinner';
import { ArrowLeft, Video, Upload, X, CheckCircle, Home, Building2 } from 'lucide-react';
import { PropertyType } from '@/types';
import { compressVideo, videoDuration, MAX_VIDEO_SECONDS } from '@/lib/compressVideo';
import { uploadToStorage, uploadPhotos, videoFrame, PhotoItem } from '@/lib/media';
import PhotoPicker from '@/components/PhotoPicker';
import OwnerHelpCard from '@/components/OwnerHelpCard';
import AreaPicker from '@/components/AreaPicker';
import MapLinkInput from '@/components/MapLinkInput';
import { parseLocation } from '@/lib/areas';

export default function AddPropertyPage() {
  const { firebaseUser, userProfile } = useAuth();
  const { t, lang } = useLanguage();
  const ta = lang === 'ta';
  const router = useRouter();
  // Admin "assisted listing": we visit the owner and post the listing for them.
  // The listing belongs to the admin account; owner name/phone go on the listing and private contact.
  const isAdmin = userProfile?.role === 'admin';
  const isMediator = userProfile?.role === 'mediator';
  const home = isAdmin ? '/admin/properties' : '/lender';
  const [fee, setFee] = useState('');

  const [propertyType, setPropertyType] = useState<PropertyType>('residential');
  const [details, setDetails] = useState<RentDetails>({});
  const [form, setForm] = useState({
    title: '', description: '', rent: '', location: '', address: '', ownerName: '',
    phone: userProfile?.role === 'admin' ? '' : (userProfile?.phone?.replace('+91', '') ?? ''),
  });
  const [videoFile, setVideoFile]         = useState<File | null>(null);
  const [videoPreview, setVideoPreview]   = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading]         = useState(false);
  const [compressing, setCompressing]     = useState(false);
  const [compressPct, setCompressPct]     = useState(0);
  const [photos, setPhotos]               = useState<PhotoItem[]>([]);
  const [photoBusy, setPhotoBusy]         = useState(false);
  const [saving, setSaving]               = useState(false);
  const [error, setError]                 = useState('');
  const [success, setSuccess]             = useState(false);
  const [lat, setLat]                     = useState<number | null>(null);
  const [lng, setLng]                     = useState<number | null>(null);
  const [locLoading, setLocLoading]       = useState(false);
  const [consent, setConsent]             = useState(false);
  const [videoError, setVideoError]       = useState('');
  const [badField, setBadField]           = useState('');
  const [photoUp, setPhotoUp]             = useState<{ done: number; total: number } | null>(null);
  const ring = (k: string) => (badField === k ? 'ring-2 ring-red-400 rounded-xl' : '');
  const FieldErr = ({ k }: { k: string }) => (badField === k && error ? <p className="text-sm text-red-600 mt-1">{error}</p> : null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const captureLocation = () => {
    if (!navigator.geolocation) { setError(t('geo_unsupported')); return; }
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setLat(pos.coords.latitude); setLng(pos.coords.longitude); setLocLoading(false); },
      () => { setError(t('location_denied')); setLocLoading(false); }
    );
  };

  const update = (field: string, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    if (field === badField) { setBadField(''); setError(''); }
  };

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
    setVideoFile(out);
    setVideoPreview(URL.createObjectURL(out));
    // No photos yet: use a frame from the video as the cover picture (owner can remove it).
    const cover = await videoFrame(out).catch(() => null);
    if (cover) setPhotos((p) => (p.length ? p : [{ file: cover, preview: URL.createObjectURL(cover) }]));
    setCompressing(false);
  };

  const clearVideo = () => {
    setVideoFile(null); setVideoPreview(null);
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  const validate = (): [string, string] | null => {
    const need = (label: string) => (ta ? `இதை நிரப்புங்கள்: ${label}` : `Please fill in: ${label}`);
    if (isAdmin && !form.ownerName.trim()) return ['ownerName', need(t('admin_owner_name'))];
    if (isMediator && !fee.trim()) return ['fee', ta ? 'உங்கள் mediator fee-ஐ போடுங்கள்' : 'Please enter your mediator fee'];
    if (!form.title.trim()) return ['title', need(t('property_title'))];
    if (!form.rent || Number(form.rent) <= 0) return ['rent', need(t('monthly_rent'))];
    if (!form.location.trim()) return ['location', need(t('location_area'))];
    if (!parseLocation(form.location).town) return ['location', t('choose_town')];
    if (!form.address.trim()) return ['address', need(t('full_address'))];
    if (!form.phone.trim() || form.phone.length < 10) return ['phone', t('valid_phone')];
    if (!consent) return ['consent', t('contact_consent_required')];
    return null;
  };

  const handleSubmit = async () => {
    const bad = validate();
    if (bad) {
      setBadField(bad[0]); setError(bad[1]);
      document.getElementById(`f-${bad[0]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setBadField('');
    if (!firebaseUser || !userProfile) { router.replace('/login'); return; }
    setError(''); setSaving(true);
    let videoUrl = '';
    try {
      if (videoFile) {
        setUploading(true);
        videoUrl = await uploadToStorage(`properties/${firebaseUser.uid}/${Date.now()}_video.mp4`, videoFile, setUploadProgress);
        setUploading(false);
      }
      const photoUrls = photos.length ? await uploadPhotos(firebaseUser.uid, photos, (done, total) => setPhotoUp({ done, total })) : [];
      // Public listing + private contact written together (contact is hidden until a tenant unlocks).
      const propertyRef = doc(collection(db, 'properties'));
      const batch = writeBatch(db);
      batch.set(contactRef(propertyRef.id), {
        phone: form.phone.trim(), address: form.address.trim(),
        ownerName: isAdmin ? form.ownerName.trim() : userProfile.name,
        ...(isAdmin ? { consentBy: 'admin', consentAdminUid: firebaseUser.uid } : {}),
        ...(lat !== null && lng !== null ? { lat, lng } : {}),
        consentAt: serverTimestamp(),
      });
      batch.set(propertyRef, {
        userId: firebaseUser.uid, lenderName: isAdmin ? form.ownerName.trim() : userProfile.name, propertyType,
        ...(isAdmin ? { assisted: true } : {}),
        ...(isMediator ? { postedBy: 'mediator', mediatorFee: fee.trim().slice(0, 60) } : {}),
        title: form.title.trim(), description: form.description.trim(),
        rent: Number(form.rent), location: form.location.trim(),
        ...(() => { const d = cleanDetails(details, propertyType); return Object.keys(d).length ? { details: d } : {}; })(),
        videoUrl, ...(photoUrls.length ? { photos: photoUrls } : {}), views: 0, likesCount: 0, savesCount: 0,
        featured: false, available: true, verified: false,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      setSuccess(true);
      setTimeout(() => router.replace(home), 1500);
    } catch (err: any) {
      setError((ta ? 'சேமிக்க முடியவில்லை. நெட் சரிபார்த்து மீண்டும் முயற்சிக்கவும். ' : 'Could not save. Check your internet and try again. ') + (err?.code ? `(${err.code})` : ''));
      setSaving(false); setUploading(false); setPhotoUp(null);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen text-center px-6">
        <CheckCircle size={56} className="text-green-500 mb-4" />
        <h2 className="text-xl font-bold text-gray-900">{t('property_added')}</h2>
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
          <h1 className="text-gray-900 font-bold text-lg">{isAdmin ? t('admin_add_for_owner') : t('add_property_title')}</h1>
        </div>
      </div>

      <div className="px-4 py-6 space-y-4">

        {!isAdmin && <OwnerHelpCard compact />}

        {/* Property Type */}
        <div className="card p-4">
          <label className="label mb-3 block">{t('property_purpose')}</label>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setPropertyType('residential')}
              className={`flex flex-col items-center py-4 rounded-2xl border-2 transition-all gap-2 ${propertyType === 'residential' ? 'border-brand-500 bg-brand-50 text-brand-600' : 'border-gray-200 bg-white text-gray-500'}`}>
              <Home size={28} />
              <span className="font-semibold text-sm">{t('residential_label')}</span>
              <span className="text-xs text-gray-400 text-center">{t('residential_desc')}</span>
            </button>
            <button type="button" onClick={() => setPropertyType('commercial')}
              className={`flex flex-col items-center py-4 rounded-2xl border-2 transition-all gap-2 ${propertyType === 'commercial' ? 'border-brand-500 bg-brand-50 text-brand-600' : 'border-gray-200 bg-white text-gray-500'}`}>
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

        {/* Video Upload */}
        <div className="card p-4">
          <label className="label">{t('property_video')}</label>
          {compressing ? (
            <div className="bg-brand-50 border border-brand-200 rounded-xl px-4 py-4 flex items-center gap-3">
              <LoadingSpinner size="sm" />
              <span className="text-brand-700 text-sm font-medium">{t('optimizing_video')} {compressPct > 0 ? `${compressPct}%` : ''}</span>
            </div>
          ) : !videoPreview ? (
            <button onClick={() => videoInputRef.current?.click()}
              className="w-full border-2 border-dashed border-gray-300 rounded-xl py-8 flex flex-col items-center gap-2 text-gray-400 hover:border-brand-400 hover:text-brand-400 transition-colors">
              <Video size={32} />
              <span className="text-sm font-medium">{t('tap_upload_video')}</span>
              <span className="text-xs">{t('video_size_hint')}</span>
            </button>
          ) : (
            <div className="relative rounded-xl overflow-hidden">
              <video src={videoPreview} controls className="w-full rounded-xl max-h-48 object-cover" />
              <button onClick={clearVideo} className="absolute top-2 right-2 bg-black/60 text-white rounded-full p-1">
                <X size={14} />
              </button>
            </div>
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
            <button type="button" onClick={captureLocation} disabled={locLoading}
              className="w-full border-2 border-dashed border-gray-300 rounded-xl py-4 flex items-center justify-center gap-2 text-gray-500 hover:border-brand-400 hover:text-brand-500 transition-colors text-sm font-medium">
              {locLoading ? t('getting_location') : t('use_my_location')}
            </button>
          )}
          {!(lat && lng) && <MapLinkInput onResolved={(la, ln) => { setLat(la); setLng(ln); setError(''); }} />}
        </div>

        {/* Details */}
        <div className="card p-4 space-y-4">
          {isAdmin && (
            <div id="f-ownerName" className={ring('ownerName')}>
              <label className="label">{t('admin_owner_name')}</label>
              <input type="text" value={form.ownerName} onChange={(e) => update('ownerName', e.target.value)} className="input-field" />
            </div>
          )}
          <div id="f-title" className={ring('title')}>
            <label className="label">{t('property_title')}</label>
            <input type="text" placeholder={propertyType === 'residential' ? 'e.g. 2 BHK Near Bus Stand' : 'e.g. Ground Floor Shop, Main Road'}
              value={form.title} onChange={(e) => update('title', e.target.value)} className="input-field" />
            <FieldErr k="title" />
          </div>
          <div>
            <label className="label">{t('description')}</label>
            <textarea placeholder={t('describe_property')} value={form.description}
              onChange={(e) => update('description', e.target.value)} rows={3} className="input-field resize-none" />
          </div>
          <div id="f-rent" className={ring('rent')}>
            <label className="label">{t('monthly_rent')}</label>
            <input type="number" inputMode="numeric" placeholder={t('rent_placeholder')}
              value={form.rent} onChange={(e) => update('rent', e.target.value)} className="input-field" />
            <FieldErr k="rent" />
          </div>
          <div id="f-location" className={ring('location')}>
            <label className="label">{t('location_area')}</label>
            <AreaPicker value={form.location} onChange={(v) => update('location', v)} />
            <FieldErr k="location" />
          </div>
          {isMediator && <div id="f-fee" className={ring('fee')}><MediatorFeeField value={fee} onChange={setFee} /><FieldErr k="fee" /></div>}
          <RentDetailsPicker value={details} onChange={setDetails} propertyType={propertyType} />
          <div id="f-address" className={ring('address')}>
            <label className="label">{t('full_address')} <span className="text-gray-400 text-xs font-normal">{t('full_address_hint')}</span></label>
            <textarea placeholder={t('address_placeholder')} value={form.address}
              onChange={(e) => update('address', e.target.value)} rows={2} className="input-field resize-none" />
            <FieldErr k="address" />
          </div>
          <div id="f-phone" className={ring('phone')}>
            <label className="label">{t('contact_phone')} <span className="text-gray-400 text-xs font-normal">{t('contact_phone_hint')}</span></label>
            <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden bg-white focus-within:ring-2 focus-within:ring-brand-400">
              <span className="px-3 py-3 text-gray-500 bg-gray-50 border-r border-gray-200 font-medium text-sm">+91</span>
              <input type="tel" inputMode="numeric" maxLength={10} placeholder="98765 43210"
                value={form.phone} onChange={(e) => update('phone', e.target.value.replace(/\D/g, ''))}
                className="flex-1 min-w-0 px-3 py-3 focus:outline-none text-gray-900" />
            </div>
            <FieldErr k="phone" />
          </div>
        </div>

        <label id="f-consent" className={`flex items-start gap-3 bg-brand-50 border border-brand-100 rounded-xl px-4 py-3 cursor-pointer ${ring('consent')}`}>
          <input type="checkbox" checked={consent} onChange={(e) => { setConsent(e.target.checked); if (badField === 'consent') { setBadField(''); setError(''); } }}
            className="mt-1 h-4 w-4 accent-brand-500 flex-shrink-0" />
          <span className="text-sm text-gray-700">
            {isAdmin ? t('admin_consent') : t('contact_consent')}{' '}
            <Link href="/terms" target="_blank" className="text-brand-600 underline">{t('terms_link')}</Link>
          </span>
        </label>

        {error && <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-600 text-sm">{error}</div>}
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
            : <><Upload size={16} /> {t('publish_property')}</>
          }
        </button>
        <div className="h-8" />
      </div>
    </div>
  );
}
