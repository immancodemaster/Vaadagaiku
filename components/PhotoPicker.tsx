'use client';

import { useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { compressImage, MAX_PHOTOS, PhotoItem } from '@/lib/media';

export default function PhotoPicker({ value, onChange, onBusy }: {
  value: PhotoItem[]; onChange: (v: PhotoItem[]) => void; onBusy?: (busy: boolean) => void;
}) {
  const { t, lang } = useLanguage();
  const ta = lang === 'ta';
  const [step, setStep] = useState<{ i: number; n: number } | null>(null);
  const [skipped, setSkipped] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const add = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith('image/'))
      .slice(0, MAX_PHOTOS - value.length);
    if (inputRef.current) inputRef.current.value = '';
    if (!files.length) return;
    setBusy(true); onBusy?.(true);
    const added: PhotoItem[] = [];
    let bad = 0;
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      setStep({ i: i + 1, n: files.length });
      try {
        const small = await compressImage(f);
        added.push({ file: small, preview: URL.createObjectURL(small) });
      } catch { bad += 1; /* unreadable image (e.g. HEIC on some browsers): skip it */ }
    }
    setSkipped(bad); setStep(null);
    onChange([...value, ...added]);
    setBusy(false); onBusy?.(false);
  };

  const remove = (i: number) => onChange(value.filter((_, j) => j !== i));

  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        {value.map((p, i) => (
          <div key={p.preview} className="relative aspect-square rounded-xl overflow-hidden bg-gray-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.preview} alt="" className="w-full h-full object-cover" />
            <button type="button" onClick={() => remove(i)} className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1">
              <X size={12} />
            </button>
            {i === 0 && <span className="absolute bottom-1 left-1 bg-brand-500 text-white text-[10px] px-1.5 rounded-full">{t('cover_photo')}</span>}
          </div>
        ))}
        {value.length < MAX_PHOTOS && (
          <button type="button" disabled={busy} onClick={() => inputRef.current?.click()}
            className="aspect-square border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center gap-1 text-gray-400 hover:border-brand-400 hover:text-brand-400">
            <Camera size={22} />
            <span className="text-xs font-medium">{busy ? '...' : t('add_photos')}</span>
          </button>
        )}
      </div>
      {busy && step && (
        <div className="mt-2 flex items-center gap-2 text-sm text-brand-700 bg-brand-50 border border-brand-200 rounded-xl px-3 py-2">
          <span className="h-4 w-4 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
          {ta ? `புகைப்படத்தை சிறிதாக்குகிறோம் ${step.i}/${step.n}…` : `Shrinking photo ${step.i} of ${step.n}…`}
        </div>
      )}
      {!busy && skipped > 0 && (
        <p className="mt-2 text-sm text-red-600">
          {ta ? `${skipped} புகைப்படத்தை படிக்க முடியவில்லை. JPG அல்லது PNG-ஆக மீண்டும் போடுங்கள்.` : `${skipped} photo${skipped > 1 ? 's' : ''} couldn't be read. Try again as JPG or PNG.`}
        </p>
      )}
      <p className="text-xs text-gray-400 mt-2">{t('photos_hint')}</p>
      <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={add} />
    </div>
  );
}
