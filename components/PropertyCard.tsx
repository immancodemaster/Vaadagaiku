'use client';

import { useRef, useState, useEffect } from 'react';
import { db } from '@/lib/firebase';
import { doc, updateDoc, increment, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { Property } from '@/types';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { PosterBadge } from '@/components/MediatorFeeField';
import { MapPin, Phone, Eye, Lock, Star, ChevronDown, ChevronUp, Home, Building2 } from 'lucide-react';
import ContactActions from './ContactActions';
import { detailBadges } from '@/lib/rentDetails';
import { visitDate } from '@/lib/visits';
import PaymentModal from './PaymentModal';

interface Props {
  property: Property;
  isLender?: boolean;
  isSaved?: boolean;
  isLiked?: boolean;
  unlockedPhone?: string;
  unlockedAddress?: string;
  onUnlock?: (phone: string, address: string) => void;
  onSaveToggle?: (saved: boolean) => void;
  onLikeToggle?: (liked: boolean) => void;
  /** Open the full detail sheet (single tap on the card). */
  onOpen?: () => void;
}

const TYPE_CONFIG = {
  residential: { label: 'Home', Icon: Home, bg: 'bg-brand-50 text-brand-700' },
  commercial:  { label: 'Commercial', Icon: Building2, bg: 'bg-accent-100 text-accent-700' },
} as const;

export default function PropertyCard({
  property, isLender,
  isSaved = false, isLiked = false,
  unlockedPhone, unlockedAddress,
  onUnlock, onSaveToggle, onLikeToggle, onOpen,
}: Props) {
  const videoRef    = useRef<HTMLVideoElement>(null);
  const cardRef     = useRef<HTMLDivElement>(null);
  const lastTapRef  = useRef(0);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { firebaseUser } = useAuth();
  const { t, lang } = useLanguage();
  const router = useRouter();
  const goLogin = () => router.push('/login?role=tenant');

  const [showPayModal, setShowPayModal] = useState(false);
  const [expanded, setExpanded]         = useState(false);
  const [viewCounted, setViewCounted]   = useState(false);
  const [saved, setSaved]               = useState(isSaved);
  const [liked, setLiked]               = useState(isLiked);
  const [showHeart, setShowHeart]       = useState(false);

  const isUnlocked = !!unlockedPhone;
  const typeConfig = TYPE_CONFIG[property.propertyType] ?? TYPE_CONFIG.residential;

  useEffect(() => { setSaved(isSaved); }, [isSaved]);
  useEffect(() => { setLiked(isLiked); }, [isLiked]);

  // Autoplay on scroll + count view
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            videoRef.current?.play().catch(() => {});
            if (!viewCounted && !isLender) {
              setViewCounted(true);
              updateDoc(doc(db, 'properties', property.id), { views: increment(1) }).catch(() => {});
            }
          } else {
            videoRef.current?.pause();
          }
        });
      },
      { threshold: 0.6 }
    );
    if (cardRef.current) observer.observe(cardRef.current);
    return () => observer.disconnect();
  }, [property.id, viewCounted, isLender]);

  const doLike = async () => {
    if (isLender) return;
    if (!firebaseUser) return goLogin();
    const likeId = `${firebaseUser.uid}_${property.id}`;
    const likeRef = doc(db, 'likes', likeId);
    if (liked) {
      await deleteDoc(likeRef).catch(() => {});
      await updateDoc(doc(db, 'properties', property.id), { likesCount: increment(-1) }).catch(() => {});
      setLiked(false);
      onLikeToggle?.(false);
    } else {
      await setDoc(likeRef, { userId: firebaseUser.uid, propertyId: property.id, createdAt: serverTimestamp() });
      await updateDoc(doc(db, 'properties', property.id), { likesCount: increment(1) }).catch(() => {});
      setLiked(true);
      onLikeToggle?.(true);
      setShowHeart(true);
      setTimeout(() => setShowHeart(false), 800);
    }
  };

  // Double tap = like; single tap = open details (waits briefly to tell them apart).
  const handleVideoTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 350) {
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
      tapTimerRef.current = null;
      lastTapRef.current = 0;
      doLike();
      return;
    }
    lastTapRef.current = now;
    if (onOpen) tapTimerRef.current = setTimeout(() => { tapTimerRef.current = null; onOpen(); }, 360);
  };
  useEffect(() => () => { if (tapTimerRef.current) clearTimeout(tapTimerRef.current); }, []);

  const handleContact = () => (firebaseUser ? setShowPayModal(true) : goLogin());

  const toggleSave = async () => {
    if (isLender) return;
    if (!firebaseUser) return goLogin();
    const saveId = `${firebaseUser.uid}_${property.id}`;
    const saveRef = doc(db, 'saves', saveId);
    if (saved) {
      await deleteDoc(saveRef).catch(() => {});
      await updateDoc(doc(db, 'properties', property.id), { savesCount: increment(-1) }).catch(() => {});
      setSaved(false);
      onSaveToggle?.(false);
    } else {
      await setDoc(saveRef, { userId: firebaseUser.uid, propertyId: property.id, createdAt: serverTimestamp() });
      await updateDoc(doc(db, 'properties', property.id), { savesCount: increment(1) }).catch(() => {});
      setSaved(true);
      onSaveToggle?.(true);
    }
  };

  return (
    <>
      <div ref={cardRef} className="card mb-4">
        {/* Video */}
        <div className="relative bg-black" style={{ paddingTop: '56.25%' }} onClick={handleVideoTap}>
          {property.videoUrl ? (
            <video
              ref={videoRef}
              src={property.videoUrl}
              poster={property.photos?.[0]}
              muted loop playsInline preload="metadata"
              controlsList="nodownload"
              onContextMenu={(e) => e.preventDefault()}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : property.photos?.length ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={property.photos[0]} alt={property.title} loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-200">
              <typeConfig.Icon size={32} className="text-gray-300" />
            </div>
          )}
          {!!property.photos?.length && (
            <div className="absolute top-9 right-2 bg-black/60 text-white text-xs px-2 py-0.5 rounded-full">📷 {property.photos.length}</div>
          )}

          {/* Type badge */}
          <div className={`absolute top-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${typeConfig.bg}`}>
            <typeConfig.Icon size={10} />
            {t(property.propertyType === 'commercial' ? 'commercial' : 'residential')}
          </div>

          {/* Bottom-left badges */}
          {!property.available && isLender && (
            <div className="absolute bottom-2 left-2 bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
              {t('occupied')}
            </div>
          )}
          {property.featured && property.available && (
            <div className="absolute bottom-2 left-2 bg-accent-400 text-gray-900 text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
              <Star size={10} fill="currentColor" /> {t('featured')}
            </div>
          )}
          {/* Verified badge — bottom right */}
          {property.verified && (
            <div className="absolute bottom-2 right-2 bg-green-700 text-white text-xs font-bold px-2 py-0.5 rounded-full">
              {property.visitedAt ? `${t('visited_badge')} · ${visitDate(property.visitedAt, lang)}` : t('verified_badge')}
            </div>
          )}

          {/* Views */}
          <div className="absolute top-2 right-2 bg-black/50 text-white text-xs px-2 py-0.5 rounded-full flex items-center gap-1">
            <Eye size={10} /> {property.views ?? 0}
          </div>

          {/* Double-tap like animation */}
          {showHeart && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span className="text-5xl animate-ping" style={{ animationDuration: '0.6s', animationIterationCount: 1 }}>👍</span>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="p-4">
          {/* Price first, like US rental apps: it is what tenants scan for. */}
          <div className="flex items-start justify-between gap-2 mb-0.5">
            <div className="flex items-baseline gap-1 mb-0.5">
              <span className="text-gray-900 font-extrabold text-xl">₹{property.rent.toLocaleString('en-IN')}</span>
              <span className="text-gray-500 text-sm">{t('per_month')}</span>
            </div>

            {/* Tenant: like + save buttons */}
            {!isLender && (
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={doLike}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-sm border transition-all ${
                    liked ? 'bg-brand-50 border-brand-300 text-brand-600' : 'bg-gray-50 border-gray-200 text-gray-500'
                  }`}
                >
                  <span>👍</span>
                  <span className="text-xs font-medium">{liked ? t('liked') : t('like')}</span>
                </button>
                <button
                  onClick={toggleSave}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-sm border transition-all ${
                    saved ? 'bg-red-50 border-red-300 text-red-500' : 'bg-gray-50 border-gray-200 text-gray-500'
                  }`}
                >
                  <span>❤️</span>
                  <span className="text-xs font-medium">{saved ? t('saved') : t('save')}</span>
                </button>
              </div>
            )}

            {/* Lender: stats */}
            {isLender && (
              <div className="flex items-center gap-3 flex-shrink-0 text-xs text-gray-500">
                <span>👍 {property.likesCount ?? 0}</span>
                <span>❤️ {property.savesCount ?? 0}</span>
              </div>
            )}
          </div>
          <button
            onClick={onOpen}
            disabled={!onOpen}
            className="block font-semibold text-gray-800 text-base leading-snug text-left mb-1"
          >
            {property.title}
          </button>
          <div className="flex items-start gap-1 text-gray-500 text-sm mb-3">
            <MapPin size={14} className="flex-shrink-0 mt-0.5" />
            <span>{property.location}</span>
          </div>
          <div className="mt-1 mb-1"><PosterBadge postedBy={property.postedBy} fee={property.mediatorFee} lang={lang} /></div>
          {detailBadges(property.details, lang).length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {detailBadges(property.details, lang).map((b) => (
                <span key={b} className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 text-xs font-medium">{b}</span>
              ))}
            </div>
          )}

          {property.description && (
            <div className="mb-3">
              <p className={`text-gray-600 text-sm ${!expanded ? 'line-clamp-2' : ''}`}>
                {property.description}
              </p>
              {property.description.length > 80 && (
                <button
                  onClick={() => setExpanded(!expanded)}
                  className="text-brand-600 text-xs font-medium flex items-center gap-0.5 mt-1"
                >
                  {expanded ? <><ChevronUp size={12} /> {t('less')}</> : <><ChevronDown size={12} /> {t('more')}</>}
                </button>
              )}
            </div>
          )}

          <div className="border-t border-gray-100 pt-3 mt-1">
            {isLender ? (
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <Phone size={14} className="text-brand-400" />
                <span>{property.phone}</span>
                <span className="text-gray-300">·</span>
                <span className="text-gray-400 text-xs truncate">{property.address}</span>
              </div>
            ) : isUnlocked ? (
              <ContactActions phone={unlockedPhone!} address={unlockedAddress} title={property.title} />
            ) : (
              <button
                onClick={handleContact}
                className="w-full flex items-center justify-center gap-2 bg-brand-500 hover:bg-brand-600 text-white py-3 rounded-xl font-semibold text-base active:bg-brand-700 transition-colors"
              >
                <Lock size={16} /> {t('contact_owner')}
              </button>
            )}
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
