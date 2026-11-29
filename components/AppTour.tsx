'use client';

import { useEffect, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';

type Role = 'tenant' | 'lender';
type Step = { icon: string; en: [string, string]; ta: [string, string] };

// Short first-visit tour. Shown once per role on this device, then hidden for good.
const STEPS: Record<Role, Step[]> = {
  tenant: [
    { icon: '🏠', en: ['Welcome to Vaadagaiku!', 'Find rental houses and shops in Thanjavur, Kumbakonam and Thiruvarur.'],
      ta: ['வாடகைக்கு-க்கு வரவேற்கிறோம்!', 'தஞ்சாவூர், கும்பகோணம், திருவாரூரில் வாடகை வீடு, கடைகளைக் கண்டுபிடியுங்கள்.'] },
    { icon: '🔍', en: ['Search your area', 'Use the filters for area, rent and house or shop.'],
      ta: ['உங்கள் பகுதியைத் தேடுங்கள்', 'பகுதி, வாடகை, வீடு/கடை என்று ஃபில்டர் செய்யலாம்.'] },
    { icon: '🎥', en: ['Watch the video', 'Every listing has a video. Tap ❤️ to save the ones you like.'],
      ta: ['வீடியோ பாருங்கள்', 'ஒவ்வொரு பதிவிலும் வீடியோ உண்டு. பிடித்ததை ❤️ தட்டி சேமிக்கலாம்.'] },
    { icon: '📞', en: ['Call the owner directly', 'Tap "Unlock Contact" to see the owner\'s phone number and address. No broker, no commission.'],
      ta: ['உரிமையாளரை நேரடியாக அழையுங்கள்', '"தொடர்பை திறக்கவும்" தட்டினால் உரிமையாளர் போன் எண், முகவரி தெரியும். புரோக்கர் இல்லை, கமிஷன் இல்லை.'] },
  ],
  lender: [
    { icon: '🏠', en: ['Welcome, owner!', 'Listing your house or shop on Vaadagaiku is free.'],
      ta: ['வணக்கம், உரிமையாளரே!', 'வாடகைக்கு-வில் உங்கள் வீடு/கடையைப் பதிவு செய்வது இலவசம்.'] },
    { icon: '➕', en: ['Add your property', 'Tap + and add a short video, the rent and the area.'],
      ta: ['பதிவு சேர்க்கவும்', '+ தட்டி, ஒரு சின்ன வீடியோ, வாடகை, பகுதியைச் சேர்க்கவும்.'] },
    { icon: '🔒', en: ['Your number stays private', 'Your phone and address are shown only to genuine tenants, not to everyone.'],
      ta: ['உங்கள் எண் பாதுகாப்பாக இருக்கும்', 'உங்கள் போன், முகவரி உண்மையான வாடகைதாரர்களுக்கு மட்டுமே தெரியும்.'] },
    { icon: '✅', en: ['Rented out?', 'Tap "Available" to switch it to "Occupied" and hide it, or delete it.'],
      ta: ['வாடகைக்கு விட்டுவிட்டீர்களா?', '"Available" பட்டனைத் தட்டி "Occupied" ஆக மாற்றி பதிவை மறைக்கலாம், அல்லது நீக்கலாம்.'] },
    { icon: '📞', en: ['Need help?', 'Tap the green "Request help" button. Our team will call you and come to list it.'],
      ta: ['உதவி வேண்டுமா?', 'பச்சை "உதவி கேளுங்கள்" பட்டனைத் தட்டுங்கள். எங்கள் குழு அழைத்து, வந்து பதிவு செய்யும்.'] },
  ],
};

const key = (role: Role) => `vaadagaiku_tour_${role}_v1`;

export default function AppTour({ role }: { role: Role }) {
  const { lang, setLang } = useLanguage();
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);

  useEffect(() => {
    try {
      if (!localStorage.getItem(key(role))) setOpen(true);
    } catch { /* storage blocked: skip the tour */ }
  }, [role]);

  const close = () => {
    try { localStorage.setItem(key(role), '1'); } catch { /* ignore */ }
    setOpen(false);
  };

  if (!open) return null;
  const steps = STEPS[role];
  const step = steps[i];
  const [title, body] = lang === 'ta' ? step.ta : step.en;
  const last = i === steps.length - 1;

  return (
    <div className="fixed inset-0 z-[100] bg-black/60 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-xl">
        <div className="flex justify-between items-center mb-4">
          <button
            onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}
            className="text-xs font-bold bg-orange-50 text-orange-600 border border-orange-200 px-3 py-1.5 rounded-lg"
          >
            {lang === 'en' ? 'தமிழ்' : 'English'}
          </button>
          <button onClick={close} className="text-gray-400 text-sm font-medium">
            {lang === 'ta' ? 'தவிர்' : 'Skip'}
          </button>
        </div>
        <div className="text-5xl text-center mb-3">{step.icon}</div>
        <h2 className="text-xl font-bold text-gray-900 text-center">{title}</h2>
        <p className="text-gray-600 text-center mt-2 leading-relaxed">{body}</p>
        <div className="flex justify-center gap-1.5 my-5">
          {steps.map((_, n) => (
            <span key={n} className={`h-2 rounded-full transition-all ${n === i ? 'w-6 bg-orange-500' : 'w-2 bg-gray-200'}`} />
          ))}
        </div>
        <div className="flex gap-2">
          {i > 0 && (
            <button onClick={() => setI(i - 1)} className="flex-1 py-3 rounded-xl border border-gray-200 font-semibold text-gray-600">
              {lang === 'ta' ? 'பின்' : 'Back'}
            </button>
          )}
          <button
            onClick={() => (last ? close() : setI(i + 1))}
            className="flex-1 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold"
          >
            {last ? (lang === 'ta' ? 'தொடங்குவோம்!' : "Let's start!") : (lang === 'ta' ? 'அடுத்து' : 'Next')}
          </button>
        </div>
      </div>
    </div>
  );
}
