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
          ? 'bg-royal-900/90 hover:bg-royal-800 text-sunset-400 border-sunset-500/40 hover:border-sunset-400/70 shadow-lg shadow-royal-950/60'
          : 'bg-white hover:bg-sunset-50 text-sunset-500 border-royal-200/80 hover:border-sunset-300 shadow-2xs hover:shadow-xs'
      } ${className}`}
    >
      <div className="relative w-5 h-5 flex items-center justify-center">
        {isDark ? (
          <Moon className="w-4 h-4 text-sunset-300 transition-transform duration-300 rotate-0 scale-100 filter drop-shadow-[0_0_6px_rgba(241,102,35,0.6)]" />
        ) : (
          <Sun className="w-4 h-4 text-sunset-500 transition-transform duration-300 rotate-0 scale-100 filter drop-shadow-[0_0_4px_rgba(241,102,35,0.45)]" />
        )}
      </div>
      <span className="sr-only">Toggle theme</span>
    </button>
  );
};
