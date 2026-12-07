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
    // Base styles with smooth transitions, NO white flash / ring-offset on touch or click
    const baseStyles =
      'group relative inline-flex items-center justify-center font-bold tracking-tight rounded-xl transition-all duration-200 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6D2932]/40 disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none active:scale-[0.985] cursor-pointer';

    const variants = {
      // Primary: Deep Burgundy #561C24 -> Merlot #6D2932 with Cream Ink (stays dark burgundy when touched!)
      primary:
        'bg-[#561C24] hover:bg-[#6D2932] active:bg-[#49161e] text-[#E8D8C4] shadow-thari-glow border border-[#6D2932]/60 hover:-translate-y-0.5 active:translate-y-0',
      
      // Secondary: Rich Velvet Merlot #6D2932 -> #561C24
      secondary:
        'bg-[#6D2932] hover:bg-[#561C24] active:bg-[#49161e] text-[#E8D8C4] shadow-craft-sm border border-[#561C24]/50 hover:-translate-y-0.5 active:translate-y-0 font-extrabold',
      
      // Outline: Warm Oat Cream #E8D8C4 / Dark Card #41151b with #C7B7A3 Border (never turns white on hover/touch!)
      outline:
        'bg-[#E8D8C4] dark:bg-[#41151b] hover:bg-[#dfd0ba] dark:hover:bg-[#561C24] active:bg-[#C7B7A3] dark:active:bg-[#6D2932] text-[#561C24] dark:text-[#E8D8C4] border border-[#C7B7A3] dark:border-[#6D2932] shadow-craft-xs hover:-translate-y-0.5 active:translate-y-0',
      
      // Ghost: Preserves surface color with subtle Sand tint (never turns white!)
      ghost:
        'bg-transparent hover:bg-[#C7B7A3]/45 dark:hover:bg-[#561C24]/70 active:bg-[#C7B7A3]/65 dark:active:bg-[#6D2932] text-[#561C24] dark:text-[#E8D8C4] border border-transparent',
      
      // Success: Deep Forest / Emerald
      success:
        'bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 text-[#E8D8C4] shadow-craft-sm border border-emerald-800/60 hover:-translate-y-0.5 active:translate-y-0',
      
      // Danger: Deep Crimson Burgundy
      danger:
        'bg-red-700 hover:bg-red-800 active:bg-red-900 text-[#E8D8C4] shadow-craft-sm border border-red-800/60 hover:-translate-y-0.5 active:translate-y-0',
      
      // Warning: Warm Sand Pill
      warning:
        'bg-[#C7B7A3] hover:bg-[#b8a58e] active:bg-[#a8947c] text-[#561C24] shadow-craft-sm border border-[#561C24]/25 hover:-translate-y-0.5 active:translate-y-0',
      
      // Accent: Soft Warm Oat / Sand Pill
      accent:
        'bg-[#C7B7A3]/65 dark:bg-[#561C24] hover:bg-[#C7B7A3]/90 dark:hover:bg-[#6D2932] active:bg-[#C7B7A3] text-[#561C24] dark:text-[#E8D8C4] border border-[#6D2932]/30 shadow-craft-xs hover:-translate-y-0.5 active:translate-y-0'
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
