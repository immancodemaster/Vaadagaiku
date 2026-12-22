'use client';
import { useLanguage } from '@/contexts/LanguageContext';

const PRESETS = ['½ month rent', '1 month rent', '₹2,000', '₹5,000'];

/** Mediator listings must state the fee the mediator asks to close the deal. */
export default function MediatorFeeField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { lang } = useLanguage();
  const ta = lang === 'ta';
  return (
    <div>
      <label className="label">{ta ? 'உங்கள் mediator fee' : 'Your mediator fee'}</label>
      <p className="text-xs text-gray-400 mb-2">
        {ta ? 'Deal முடிந்ததும் tenant-இடம் வாங்கும் தொகை. இது listing-ல் தெரியும்.' : 'What you charge when the deal closes. Tenants see this on the listing.'}
      </p>
      <div className="flex flex-wrap gap-2 mb-2">
        {PRESETS.map((p) => (
          <button key={p} type="button" onClick={() => onChange(p)}
            className={`px-3 py-1.5 rounded-full text-sm border ${value === p ? 'bg-amber-100 border-amber-400 text-amber-900' : 'bg-white border-gray-200 text-gray-600'}`}>
            {p}
          </button>
        ))}
      </div>
      <input type="text" maxLength={60} value={value} onChange={(e) => onChange(e.target.value)}
        placeholder={ta ? 'அல்லது நீங்களே எழுதுங்கள்' : 'Or type your own'} className="input-field" />
    </div>
  );
}

/** Small line shown on cards and the detail view: owner direct vs mediator with fee. */
export function PosterBadge({ postedBy, fee, lang }: { postedBy?: string; fee?: string; lang: string }) {
  const ta = lang === 'ta';
  if (postedBy === 'mediator') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 rounded-full px-2 py-0.5">
        {ta ? 'Mediator' : 'Mediator'} · {ta ? 'Fee' : 'Fee'}: {fee}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold bg-green-50 text-green-800 border border-green-200 rounded-full px-2 py-0.5">
      {ta ? 'Owner நேரடி · Commission இல்லை' : 'Owner direct · No commission'}
    </span>
  );
}
