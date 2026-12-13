'use client';

import { useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { compressImage, MAX_PHOTOS, PhotoItem } from '@/lib/media';

export default function PhotoPicker({ value, onChange, onBusy }: {
  value: PhotoItem[]; onChange: (v: PhotoItem[]) => void; onBusy?: (busy: boolean) => void;
}) {
  const { t } = useLanguage();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const add = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith('image/'))
      .slice(0, MAX_PHOTOS - value.length);
    if (inputRef.current) inputRef.current.value = '';
    if (!files.length) return;
    setBusy(true); onBusy?.(true);
    const added: PhotoItem[] = [];
    for (const f of files) {
      try {
        const small = await compressImage(f);
        added.push({ file: small, preview: URL.createObjectURL(small) });
      } catch { /* unreadable image (e.g. HEIC on some browsers): skip it */ }
    }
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
      <p className="text-xs text-gray-400 mt-2">{t('photos_hint')}</p>
      <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={add} />
    </div>
  );
}
