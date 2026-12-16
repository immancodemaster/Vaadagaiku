'use client';

import { PropertyType } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import { ADVANCE_LABEL, DETAIL_CHOICES, RentDetails } from '@/lib/rentDetails';

interface Props {
  value: RentDetails;
  onChange: (v: RentDetails) => void;
  propertyType: PropertyType;
}

/** Tap-to-pick chips for the owner's listing form. Tapping a picked chip clears it. */
export default function RentDetailsPicker({ value, onChange, propertyType }: Props) {
  const { lang } = useLanguage();
  const choices = DETAIL_CHOICES.filter((c) => propertyType === 'residential' || !c.residentialOnly);

  return (
    <div className="space-y-3">
      {choices.map((c) => (
        <div key={c.key}>
          <label className="label">{c.label[lang]}</label>
          <div className="flex flex-wrap gap-2">
            {c.options.map((o) => {
              const on = value[c.key] === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => onChange({ ...value, [c.key]: on ? undefined : o.value })}
                  className={`px-3 py-1.5 rounded-full border text-sm font-medium transition-colors ${
                    on ? 'bg-brand-500 text-white border-brand-500' : 'bg-white text-gray-600 border-gray-200'
                  }`}
                >
                  {o.label[lang]}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <div>
        <label className="label">{ADVANCE_LABEL[lang]}</label>
        <input
          type="number"
          inputMode="numeric"
          placeholder="e.g. 20000"
          value={value.advance ?? ''}
          onChange={(e) => onChange({ ...value, advance: e.target.value ? Number(e.target.value) : undefined })}
          className="input-field"
        />
      </div>
    </div>
  );
}
