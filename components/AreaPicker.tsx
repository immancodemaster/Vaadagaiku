'use client';

import { useEffect, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { AREAS, TOWNS, TownId, composeLocation, parseLocation } from '@/lib/areas';

/** Town buttons + area box with suggestions. Emits "Area, Town" as the listing location. */
export default function AreaPicker({ value, onChange }: { value: string; onChange: (location: string) => void }) {
  const { lang, t } = useLanguage();
  const initial = parseLocation(value);
  const [town, setTown] = useState<TownId | ''>(initial.town);
  const [area, setArea] = useState(initial.area);

  // Pick up the saved value when an edit page finishes loading.
  useEffect(() => {
    const p = parseLocation(value);
    if (composeLocation(p.area, p.town) !== composeLocation(area, town)) { setTown(p.town); setArea(p.area); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const emit = (a: string, tw: TownId | '') => onChange(composeLocation(a, tw));

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2">
        {TOWNS.map((tw) => (
          <button
            key={tw.id}
            type="button"
            onClick={() => { setTown(tw.id); emit(area, tw.id); }}
            className={`py-2.5 rounded-xl border text-sm font-semibold transition-colors ${
              town === tw.id ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-gray-700 border-gray-200'
            }`}
          >
            {lang === 'ta' ? tw.ta : tw.en}
          </button>
        ))}
      </div>
      <input
        type="text"
        list={town ? `areas-${town}` : undefined}
        placeholder={t('area_placeholder')}
        value={area}
        maxLength={120}
        onChange={(e) => { setArea(e.target.value); emit(e.target.value, town); }}
        className="input-field"
      />
      {town && (
        <datalist id={`areas-${town}`}>
          {AREAS[town].map((a) => <option key={a} value={a} />)}
        </datalist>
      )}
    </div>
  );
}
