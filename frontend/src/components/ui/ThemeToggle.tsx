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
          ? 'bg-[#561C24] hover:bg-[#6D2932] active:bg-[#6D2932] text-[#E8D8C4] border-[#6D2932] shadow-lg'
          : 'bg-[#f3eadf] hover:bg-[#C7B7A3]/60 active:bg-[#C7B7A3] text-[#561C24] border-[#C7B7A3] shadow-2xs'
      } ${className}`}
    >
      <div className="relative w-5 h-5 flex items-center justify-center">
        {isDark ? (
          <Moon className="w-4 h-4 text-[#E8D8C4] transition-transform duration-300 rotate-0 scale-100" />
        ) : (
          <Sun className="w-4 h-4 text-[#6D2932] transition-transform duration-300 rotate-0 scale-100" />
        )}
      </div>
      <span className="sr-only">Toggle theme</span>
    </button>
  );
};
