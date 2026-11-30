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
      // Primary: Vibrant Royal Indigo to Violet with glow & elevation
      primary:
        'bg-gradient-to-r from-indigo-700 via-indigo-800 to-indigo-950 dark:from-indigo-600 dark:via-indigo-700 dark:to-violet-800 text-white shadow-craft-sm hover:shadow-craft dark:shadow-indigo-500/25 hover:dark:shadow-indigo-500/40 border border-indigo-700/80 dark:border-indigo-500/50 hover:-translate-y-0.5 active:translate-y-0 focus:ring-indigo-600/40',
      
      // Secondary: Warm Vibrant Amber Gold
      secondary:
        'bg-gradient-to-r from-amber-500 to-amber-600 dark:from-amber-400 dark:to-amber-500 text-slate-950 shadow-craft-sm hover:shadow-craft dark:shadow-amber-500/25 hover:dark:shadow-amber-500/40 border border-amber-600/40 dark:border-amber-400/50 hover:-translate-y-0.5 active:translate-y-0 focus:ring-amber-500/40 font-extrabold',
      
      // Outline: Clean White / Dark Slate with Natural Textile Stone Border
      outline:
        'bg-white dark:bg-slate-900 hover:bg-stone-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 border border-stone-200 dark:border-slate-700 shadow-craft-xs hover:shadow-craft-sm hover:border-stone-300 dark:hover:border-slate-600 focus:ring-indigo-500/20 hover:-translate-y-0.5 active:translate-y-0',
      
      // Ghost: Interactive transparent
      ghost:
        'text-slate-700 dark:text-slate-200 hover:bg-stone-100/80 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white focus:ring-stone-400/30 border border-transparent',
      
      // Success: Vibrant Leaf Emerald
      success:
        'bg-gradient-to-r from-emerald-600 to-teal-700 dark:from-emerald-500 dark:to-teal-600 text-white shadow-craft-sm hover:shadow-craft dark:shadow-emerald-500/25 border border-emerald-600/60 dark:border-emerald-500/50 hover:-translate-y-0.5 active:translate-y-0 focus:ring-emerald-600/40',
      
      // Danger: Vibrant Madder Red
      danger:
        'bg-gradient-to-r from-red-600 to-rose-700 dark:from-red-500 dark:to-rose-600 text-white shadow-craft-sm hover:shadow-craft dark:shadow-red-500/25 border border-red-600/60 dark:border-red-500/50 hover:-translate-y-0.5 active:translate-y-0 focus:ring-red-600/40',
      
      // Warning: Soft Alert Ochre
      warning:
        'bg-gradient-to-r from-amber-600 to-amber-700 dark:from-amber-500 dark:to-amber-600 text-white shadow-craft-sm hover:shadow-craft dark:shadow-amber-500/25 border border-amber-600/60 dark:border-amber-500/50 hover:-translate-y-0.5 active:translate-y-0 focus:ring-amber-600/40',
      
      // Accent: Warm Golden Sand / Dark Amber Pill
      accent:
        'bg-amber-100 dark:bg-amber-950/60 hover:bg-amber-200/80 dark:hover:bg-amber-900/60 text-amber-950 dark:text-amber-200 border border-amber-300/80 dark:border-amber-700/60 shadow-craft-xs hover:shadow-craft-sm focus:ring-amber-500/30 hover:-translate-y-0.5 active:translate-y-0'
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
