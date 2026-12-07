import React from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'success' | 'danger' | 'warning' | 'accent';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  isLoading?: boolean;
  loadingText?: string;
  icon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  withArrow?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      loadingText,
      icon,
      rightIcon,
      withArrow = false,
      className = '',
      disabled,
      type = 'button',
      ...props
    },
    ref
  ) => {
    // Base styles with smooth 150-250ms transitions, font weight, micro-elevation
    const baseStyles =
      'group relative inline-flex items-center justify-center font-bold tracking-tight rounded-xl transition-all duration-200 select-none focus:outline-hidden focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none active:scale-[0.985] cursor-pointer';

    const variants = {
      // Primary: Signature #262262 -> #f16623 Gradient with Ambient Glow
      primary:
        'bg-gradient-to-r from-[#262262] via-[#6e384e] to-[#f16623] text-white shadow-thari-glow hover:brightness-110 border border-white/15 hover:-translate-y-0.5 active:translate-y-0 focus:ring-[#f16623]/40',
      
      // Secondary: Vibrant Sunset Tangerine (#f16623)
      secondary:
        'bg-gradient-to-r from-[#f16623] to-[#e04f13] text-white shadow-craft-sm hover:shadow-thari-glow border border-[#f16623]/60 hover:-translate-y-0.5 active:translate-y-0 focus:ring-[#f16623]/40 font-extrabold',
      
      // Outline: Clean White / Deep Royal with Subtle Border & Tangerine Hover
      outline:
        'bg-white dark:bg-[#191642] hover:bg-royal-50/70 dark:hover:bg-royal-800/80 text-royal-900 dark:text-slate-100 border border-royal-200/80 dark:border-royal-700/80 shadow-craft-xs hover:shadow-craft-sm hover:border-sunset-400/70 dark:hover:border-sunset-400/60 focus:ring-sunset-500/25 hover:-translate-y-0.5 active:translate-y-0',
      
      // Ghost: Interactive transparent
      ghost:
        'text-royal-800 dark:text-slate-200 hover:bg-royal-50/90 dark:hover:bg-royal-900/70 hover:text-royal-950 dark:hover:text-white focus:ring-royal-400/30 border border-transparent',
      
      // Success: Vibrant Leaf Emerald
      success:
        'bg-gradient-to-r from-emerald-600 to-teal-700 dark:from-emerald-500 dark:to-teal-600 text-white shadow-craft-sm hover:shadow-craft dark:shadow-emerald-500/25 border border-emerald-600/60 dark:border-emerald-500/50 hover:-translate-y-0.5 active:translate-y-0 focus:ring-emerald-600/40',
      
      // Danger: Vibrant Madder Red
      danger:
        'bg-gradient-to-r from-red-600 to-rose-700 dark:from-red-500 dark:to-rose-600 text-white shadow-craft-sm hover:shadow-craft dark:shadow-red-500/25 border border-red-600/60 dark:border-red-500/50 hover:-translate-y-0.5 active:translate-y-0 focus:ring-red-600/40',
      
      // Warning: Deep Royal Indigo Highlight
      warning:
        'bg-gradient-to-r from-[#262262] to-[#3f3596] text-white shadow-craft-sm hover:shadow-craft border border-royal-600/60 hover:-translate-y-0.5 active:translate-y-0 focus:ring-royal-600/40',
      
      // Accent: Soft Sunset Tangerine / Royal Pill
      accent:
        'bg-sunset-100 dark:bg-sunset-950/60 hover:bg-sunset-200/80 dark:hover:bg-sunset-900/70 text-sunset-900 dark:text-sunset-200 border border-sunset-300/80 dark:border-sunset-600/50 shadow-craft-xs hover:shadow-craft-sm focus:ring-sunset-500/30 hover:-translate-y-0.5 active:translate-y-0'
    };

    const sizes = {
      xs: 'text-[11px] px-2.5 py-1 gap-1.5 rounded-lg',
      sm: 'text-xs px-3.5 py-1.5 gap-1.5 rounded-lg',
      md: 'text-xs sm:text-sm px-4.5 py-2.5 gap-2 rounded-xl',
      lg: 'text-sm sm:text-base px-6 py-3 gap-2.5 font-extrabold rounded-xl',
      xl: 'text-base sm:text-lg px-7 py-3.5 gap-3 font-black rounded-2xl'
    };

    return (
      <button
        ref={ref}
        type={type}
        className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin shrink-0 -ml-0.5" />
            <span>{loadingText || children || 'Loading...'}</span>
          </>
        ) : (
          <>
            {icon && <span className="shrink-0 transition-transform duration-200">{icon}</span>}
            <span className="truncate">{children}</span>
            {rightIcon && <span className="shrink-0 transition-transform duration-200">{rightIcon}</span>}
            {withArrow && (
              <ArrowRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
            )}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
