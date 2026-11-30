import React from 'react';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { Sun, Moon } from 'lucide-react';

interface ThemeToggleProps {
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className = '' }) => {
  const { isDark, toggleTheme } = useTheme();
  const { language } = useLanguage();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={
        isDark
          ? language === 'ta'
            ? 'ஒளி பயன்முறைக்கு மாறுக'
            : 'Switch to Light Mode'
          : language === 'ta'
          ? 'இருண்ட பயன்முறைக்கு மாறுக'
          : 'Switch to Dark Mode'
      }
      className={`relative inline-flex items-center justify-center p-2 rounded-xl transition-all duration-300 border cursor-pointer select-none active:scale-95 ${
        isDark
          ? 'bg-slate-900/90 hover:bg-slate-800 text-amber-300 border-indigo-500/30 hover:border-indigo-400/60 shadow-lg shadow-indigo-950/50 hover:shadow-indigo-500/20'
          : 'bg-white hover:bg-amber-50/80 text-amber-600 border-stone-200/90 hover:border-amber-300 shadow-2xs hover:shadow-xs'
      } ${className}`}
    >
      <div className="relative w-5 h-5 flex items-center justify-center">
        {isDark ? (
          <Moon className="w-4 h-4 text-amber-300 transition-transform duration-300 rotate-0 scale-100 filter drop-shadow-[0_0_6px_rgba(252,211,77,0.5)]" />
        ) : (
          <Sun className="w-4 h-4 text-amber-600 transition-transform duration-300 rotate-0 scale-100 filter drop-shadow-[0_0_4px_rgba(245,158,11,0.4)]" />
        )}
      </div>
      <span className="sr-only">Toggle theme</span>
    </button>
  );
};
