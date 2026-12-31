'use client';

import { useRef, useState } from 'react';
import { Property } from '@/types';
import { useRouter } from 'next/navigation';
import { MapPin, X, Star, Eye, Home, Building2, Lock } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { detailRows } from '@/lib/rentDetails';
import { useBackToClose } from '@/hooks/useBackToClose';
import ContactActions from './ContactActions';
import PaymentModal from './PaymentModal';
import SaveButton from './SaveButton';
import { PosterBadge } from './MediatorFeeField';
import { loginToListing } from '@/lib/login-return';

interface Props {
  property: Property;
  unlockedPhone?: string;
  unlockedAddress?: string;
  isSaved?: boolean;
  onClose: () => void;
  onSaveToggle?: (saved: boolean) => void;
  onUnlock?: (phone: string, address: string) => void;
}

const TYPE_CONFIG = {
  residential: { label: 'Home', Icon: Home, bg: 'bg-brand-100 text-brand-700' },
  commercial:  { label: 'Commercial', Icon: Building2, bg: 'bg-accent-100 text-accent-700' },
} as const;

export default function PropertyDetailModal({ property, unlockedPhone, unlockedAddress, isSaved, onClose, onUnlock, onSaveToggle }: Props) {
  useBackToClose(onClose);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [showPayModal, setShowPayModal] = useState(false);
  const { firebaseUser } = useAuth();
  const { t, lang } = useLanguage();
  const router = useRouter();
  const handleContact = () => (firebaseUser ? setShowPayModal(true) : router.push(loginToListing(property.id)));

  const typeConfig = TYPE_CONFIG[property.propertyType] ?? TYPE_CONFIG.residential;
  const isOccupied = !property.available;
  const isUnlocked = !!unlockedPhone;

  const openDirections = () => {
    if (!property.lat || !property.lng) return;
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const url = `https://www.google.com/maps/dir/?api=1&origin=${pos.coords.latitude},${pos.coords.longitude}&destination=${property.lat},${property.lng}&travelmode=driving`;
          window.open(url, '_blank');
        },
        () => window.open(`https://maps.google.com/maps?q=${property.lat},${property.lng}`, '_blank')
      );
    } else {
      window.open(`https://maps.google.com/maps?q=${property.lat},${property.lng}`, '_blank');
    }
  };


  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <div className="absolute inset-0 bg-black/60" onClick={onClose} />
        <div className="relative w-full bg-white rounded-t-3xl max-h-[92vh] overflow-y-auto">
          {/* Drag handle */}
          <div className="flex justify-center pt-3 pb-1">
            <div className="w-10 h-1 bg-gray-300 rounded-full" />
          </div>

          {/* Close */}
          <button onClick={onClose} aria-label="Close" className="absolute top-3 right-3 z-10 p-2.5 bg-gray-100 rounded-full">
            <X size={16} className="text-gray-600" />
          </button>

          {/* Verified banner */}
          {property.verified && (
            <div className="mx-4 mt-2 bg-green-50 border border-green-200 rounded-xl px-4 py-2.5 flex items-center gap-2">
              <span className="text-lg">✅</span>
              <span className="text-green-800 text-sm font-semibold">{t('verified_by')}</span>
            </div>
          )}

          {/* Occupied banner */}
          {isOccupied && (
            <div className="mx-4 mt-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-center gap-2">
              <span className="text-xl">🏠</span>
              <div>
                <p className="text-red-700 font-semibold text-sm">{t('property_occupied')}</p>
                <p className="text-red-500 text-xs">{t('occupied_desc')}</p>
              </div>
            </div>
          )}

          {/* Video */}
          <div className="relative bg-black mt-2" style={{ paddingTop: '56.25%' }}>
            {property.videoUrl ? (
              <video
                ref={videoRef}
                src={property.videoUrl}
                poster={property.photos?.[0]}
                controls muted playsInline
                controlsList="nodownload"
                onContextMenu={(e) => e.preventDefault()}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : property.photos?.length ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={property.photos[0]} alt={property.title} className="absolute inset-0 w-full h-full object-cover" />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-200">
                <typeConfig.Icon size={40} className="text-gray-300" />
              </div>
            )}
            <div className={`absolute top-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${typeConfig.bg}`}>
              <typeConfig.Icon size={10} /> {t(property.propertyType === 'commercial' ? 'commercial' : 'residential')}
            </div>
            {property.featured && (
              <div className="absolute bottom-2 left-2 bg-accent-400 text-gray-900 text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                <Star size={10} fill="currentColor" /> {t('featured')}
              </div>
            )}
            <div className="absolute top-2 right-2 bg-black/50 text-white text-xs px-2 py-0.5 rounded-full flex items-center gap-1">
              <Eye size={10} /> {property.views ?? 0}
            </div>
          </div>

          {!!property.photos?.length && (property.videoUrl || property.photos.length > 1) && (
            <div className="flex gap-2 overflow-x-auto snap-x px-4 pt-3">
              {property.photos.map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <a key={src} href={src} target="_blank" rel="noopener noreferrer" className="snap-start flex-shrink-0">
                  <img src={src} alt={`${property.title} ${i + 1}`} loading="lazy" className="h-28 w-40 object-cover rounded-xl" />
                </a>
              ))}
            </div>
          )}

          <div className="px-4 py-4">
            {/* Title + Rent */}
            <div className="flex items-start justify-between gap-2 mb-2">
              <h2 className="font-bold text-gray-900 text-lg leading-tight flex-1 min-w-0 break-words">{property.title}</h2>
              <div className="text-brand-500 font-bold text-lg whitespace-nowrap">
                ₹{property.rent.toLocaleString('en-IN')}
                <span className="text-gray-400 font-normal text-xs">{t('per_month')}</span>
              </div>
            </div>

            {/* Location */}
            <div className="flex items-center gap-1 text-gray-500 text-sm mb-3">
              <MapPin size={13} className="flex-shrink-0" />
              <span>{property.location}</span>
            </div>

            {/* Who posted it (and the mediator's fee) + save */}
            <div className="flex items-center justify-between gap-2 mb-3">
              <PosterBadge postedBy={property.postedBy} fee={property.mediatorFee} lang={lang} />
              <SaveButton propertyId={property.id} isSaved={!!isSaved} onSaveToggle={onSaveToggle} />
            </div>

            {/* Local rent details */}
            {detailRows(property.details, lang).length > 0 && (
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 mb-4 text-sm">
                {detailRows(property.details, lang).map((r) => (
                  <div key={r.label} className="flex justify-between gap-2 border-b border-gray-100 py-1">
                    <span className="text-gray-500">{r.label}</span>
                    <span className="text-gray-800 font-medium text-right">{r.value}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Description */}
            {property.description && (
              <p className="text-gray-600 text-sm mb-4 leading-relaxed">{property.description}</p>
            )}

            {/* Contact */}
            {!isOccupied && (
              <div className="border-t border-gray-100 pt-4">
                {isUnlocked ? (
                  <div className="space-y-2">
                    <p className="text-xs text-gray-400 font-medium uppercase tracking-wide mb-2">{t('contact_details')}</p>
                    <ContactActions phone={unlockedPhone!} address={unlockedAddress} title={property.title} size="md" />
                    {property.lat && property.lng && (
                      <button
                        onClick={openDirections}
                        className="w-full flex items-center justify-center gap-2 bg-white text-brand-600 border-2 border-brand-500 py-2.5 rounded-xl font-semibold text-sm hover:bg-brand-50 transition-colors"
                      >
                        {t('get_directions')}
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    onClick={handleContact}
                    className="w-full flex items-center justify-center gap-2 bg-brand-500 hover:bg-brand-600 text-white py-3 rounded-xl font-semibold text-base active:bg-brand-700 transition-colors"
                  >
                    <Lock size={16} /> {t(property.postedBy === 'mediator' ? 'contact_mediator' : 'contact_owner')}
                  </button>
                )}
              </div>
            )}

            {isOccupied && (
              <div className="border-t border-gray-100 pt-4">
                <p className="text-center text-gray-400 text-sm">{t('contact_unavailable')}</p>
              </div>
            )}

            <div className="h-6" />
          </div>
        </div>
      </div>

      {showPayModal && (
        <PaymentModal
          property={property}
          onClose={() => setShowPayModal(false)}
          onSuccess={(phone, address) => { setShowPayModal(false); onUnlock?.(phone, address); }}
        />
      )}
    </>
  );
}
