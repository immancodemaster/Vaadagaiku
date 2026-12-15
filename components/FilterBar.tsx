'use client';

import { useState } from 'react';
import { SlidersHorizontal, X, Home, Building2 } from 'lucide-react';
import { PropertyType } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import { AREAS, TOWNS, TownId } from '@/lib/areas';

interface Filters {
  town: TownId | '';
  location: string;
  minRent: string;
  maxRent: string;
  propertyType: PropertyType | '';
}

interface FilterBarProps {
  filters: Filters;
  onChange: (filters: Filters) => void;
}

export default function FilterBar({ filters, onChange }: FilterBarProps) {
  const [open, setOpen] = useState(false);
  const { lang, t } = useLanguage();
  const hasFilters = filters.town || filters.location || filters.minRent || filters.maxRent || filters.propertyType;

  const clear = () => onChange({ town: '', location: '', minRent: '', maxRent: '', propertyType: '' });

  const setType = (t: PropertyType | '') =>
    onChange({ ...filters, propertyType: filters.propertyType === t ? '' : t });

  return (
    <div className="px-4 py-3 bg-white border-b border-gray-100">
      {/* Type toggle pills — always visible */}
      <div className="flex gap-2 mb-3">
        <button
          onClick={() => setType('residential')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-sm font-semibold transition-colors ${
            filters.propertyType === 'residential'
              ? 'bg-brand-500 text-white border-brand-500'
              : 'bg-white text-gray-600 border-gray-200 hover:border-brand-300'
          }`}
        >
          <Home size={14} /> {t('residential')}
        </button>
        <button
          onClick={() => setType('commercial')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-sm font-semibold transition-colors ${
            filters.propertyType === 'commercial'
              ? 'bg-brand-500 text-white border-brand-500'
              : 'bg-white text-gray-600 border-gray-200 hover:border-brand-300'
          }`}
        >
          <Building2 size={14} /> {t('commercial')}
        </button>
      </div>

      {/* Town chips */}
      <div className="flex gap-2 mb-3 overflow-x-auto">
        {[{ id: '' as const, label: t('all_towns') }, ...TOWNS.map((tw) => ({ id: tw.id, label: lang === 'ta' ? tw.ta : tw.en }))].map((c) => (
          <button
            key={c.id || 'all'}
            onClick={() => onChange({ ...filters, town: c.id, location: '' })}
            className={`px-3 py-1.5 rounded-full border text-sm font-medium whitespace-nowrap transition-colors ${
              filters.town === c.id ? 'bg-brand-500 text-white border-brand-500' : 'bg-white text-gray-600 border-gray-200'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Search + more filters */}
      <div className="flex gap-2">
        <input
          type="text"
          placeholder={t('area_placeholder')}
          list={filters.town ? `filter-areas-${filters.town}` : undefined}
          value={filters.location}
          onChange={(e) => onChange({ ...filters, location: e.target.value })}
          className="flex-1 min-w-0 w-0 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-gray-50"
        />
        <button
          onClick={() => setOpen(!open)}
          className={`shrink-0 flex items-center gap-1 px-3 py-2 rounded-xl border text-sm font-medium transition-colors ${
            filters.minRent || filters.maxRent
              ? 'bg-brand-500 text-white border-brand-500'
              : 'border-gray-200 text-gray-600 bg-white'
          }`}
        >
          <SlidersHorizontal size={14} /> ₹
        </button>
        {hasFilters && (
          <button onClick={clear} className="shrink-0 px-3 py-2 rounded-xl border border-red-200 text-red-400 bg-white text-sm">
            <X size={14} />
          </button>
        )}
      </div>

      {filters.town && (
        <datalist id={`filter-areas-${filters.town}`}>
          {AREAS[filters.town].map((a) => <option key={a} value={a} />)}
        </datalist>
      )}

      {open && (
        <div className="mt-2 flex gap-2">
          <input
            type="number"
            inputMode="numeric"
            placeholder={t('min_rent')}
            value={filters.minRent}
            onChange={(e) => onChange({ ...filters, minRent: e.target.value })}
            className="flex-1 min-w-0 w-0 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-gray-50"
          />
          <input
            type="number"
            inputMode="numeric"
            placeholder={t('max_rent')}
            value={filters.maxRent}
            onChange={(e) => onChange({ ...filters, maxRent: e.target.value })}
            className="flex-1 min-w-0 w-0 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 bg-gray-50"
          />
        </div>
      )}
    </div>
  );
}
