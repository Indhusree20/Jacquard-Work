import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { ThariLogo } from '../ui/ThariLogo';

export const Footer: React.FC = () => {
  const { t, language } = useLanguage();

  return (
    <footer className="relative bg-gradient-to-br from-[#16133d] via-[#262262] to-[#3a1f3c] text-slate-300 border-t border-royal-800 text-xs py-10 mt-auto overflow-hidden">
      <div className="absolute top-0 inset-x-0 h-[3px] bg-thari-gradient" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5 text-white font-bold text-base">
              <ThariLogo size="sm" withText={false} iconClassName="!bg-white/10 !border-white/20" />
              <span>{t('app.name', 'Jacquard Work Management Platform')}</span>
            </div>
            <p className="text-slate-300/85 text-xs leading-relaxed max-w-md">
              {t(
                'app.tagline',
                'Digitizing the business workflow and artisan coordination for Tamil Nadu traditional handloom and Jacquard weavers.'
              )}
            </p>
            <div className="flex items-center gap-2 pt-1">
              <span className="w-3 h-3 rounded-full bg-sunset-500 shadow-sm" />
              <span className="w-3 h-3 rounded-full bg-royal-600 border border-white/30 shadow-sm" />
              <span className="w-3 h-3 rounded-full bg-sunset-400 shadow-sm" />
            </div>
          </div>

          <div>
            <h4 className="text-sunset-300 font-semibold text-xs uppercase tracking-wider mb-3">
              {language === 'ta' ? 'முக்கிய கைத்தறி மண்டலங்கள்' : 'Active Handloom Clusters'}
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-300/90">
              <li>Salem (சேலம் - அம்மாபேட்டை, குகை)</li>
              <li>Kanchipuram (காஞ்சிபுரம் பட்டு)</li>
              <li>Erode (ஈரோடு - சென்னிமலை, பவானி)</li>
              <li>Coimbatore (கோயம்புத்தூர் - சோமனூர்)</li>
              <li>Tiruppur & Namakkal (ராசிபுரம்)</li>
            </ul>
          </div>

          <div>
            <h4 className="text-sunset-300 font-semibold text-xs uppercase tracking-wider mb-3">
              {language === 'ta' ? 'சேவைகள்' : 'Jacquard Services'}
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-300/90">
              <li>Jacquard Box Installation</li>
              <li>Design Card Punching & Lacing</li>
              <li>Harness & Cord Mounting</li>
              <li>Border Pattern Modification</li>
              <li>Loom Re-leveling & Overhaul</li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-300/75">
          <p>{t('app.copyright')}</p>
          <div className="flex items-center gap-4">
            <span>Tamil Nadu Handloom Digital Initiative</span>
            <span className="text-sunset-400">•</span>
            <span>Version 1.0</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
