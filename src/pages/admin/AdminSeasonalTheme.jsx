import React from 'react';
import { Palette } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import SeasonalThemeControl from '../../components/app/SeasonalThemeControl';

/** Admin › Theme: seasonal looks for the whole site (for now: the New Year look). */
export default function AdminSeasonalTheme() {
  const { language, dir } = useLanguage();
  const ar = language === 'ar' || dir === 'rtl';
  return (
    <div className="mx-auto w-full max-w-5xl space-y-5" dir={ar ? 'rtl' : 'ltr'}>
      <header className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[#e0b45a]/40 bg-[#e0b45a]/10 text-[#b67c18]">
          <Palette className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-xl font-black text-[var(--color-text)]">{ar ? 'الثيم' : 'Theme'}</h1>
          <p className="mt-0.5 text-sm text-[var(--color-text-secondary)]">
            {ar
              ? 'مظاهر موسمية تظهر لكل زوار الموقع دون تغيير ألوانه الأساسية. المتاح حاليًا: شكل السنة الجديدة.'
              : 'Seasonal looks shown to every visitor without changing the site colours. Available now: New Year look.'}
          </p>
        </div>
      </header>
      <SeasonalThemeControl />
    </div>
  );
}
