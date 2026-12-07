import React from 'react';

export interface ThariBackgroundProps {
  children?: React.ReactNode;
  src?: string;
  intensity?: 'subtle' | 'default' | 'login' | 'dense';
  className?: string;
}

export const ThariBackground: React.FC<ThariBackgroundProps> = ({
  children,
  src = '/images/thari-background.webp',
  intensity = 'default',
  className = ''
}) => {
  // Intensity presets for different page types
  const opacityConfig = {
    subtle: 'opacity-[0.08] sm:opacity-[0.10] lg:opacity-[0.12] dark:opacity-[0.06]',
    default: 'opacity-[0.10] sm:opacity-[0.12] lg:opacity-[0.15] dark:opacity-[0.08]',
    login: 'opacity-[0.11] sm:opacity-[0.14] lg:opacity-[0.16] dark:opacity-[0.09]',
    dense: 'opacity-[0.07] sm:opacity-[0.09] lg:opacity-[0.11] dark:opacity-[0.05]'
  }[intensity];

  return (
    <div className={`relative min-h-screen w-full bg-[#faf8fc] text-[#16133d] dark:bg-[#100e2b] dark:text-slate-100 transition-colors duration-300 ${className}`}>
      {/* Fixed Full-Page Thari Background Visual Layer */}
      <div
        className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden"
        aria-hidden="true"
      >
        {/* Real High-Resolution Handloom Workshop Image */}
        <img
          src={src}
          alt=""
          loading="eager"
          className={`w-full h-full object-cover object-center ${opacityConfig} transition-opacity duration-700 filter saturate-[0.90] contrast-[1.02] dark:invert-0 dark:brightness-90`}
          onError={(e) => {
            const target = e.currentTarget;
            if (target.src !== `${window.location.origin}/thari-background.webp`) {
              target.src = '/thari-background.webp';
            }
          }}
        />

        {/* Soft Protective Overlay with balanced translucency */}
        <div className="absolute inset-0 bg-[#faf8fc]/78 dark:bg-[#100e2b]/84 backdrop-blur-[0.4px] transition-colors duration-300" />

        {/* Dual-Corner #f16623 Sunset & #262262 Royal Indigo Atmospheric Glows */}
        <div
          className="absolute -top-32 -left-32 w-[36rem] h-[36rem] rounded-full opacity-25 dark:opacity-35 blur-3xl"
          style={{ background: 'radial-gradient(circle, #f16623 0%, transparent 70%)' }}
        />
        <div
          className="absolute -top-24 -right-24 w-[34rem] h-[34rem] rounded-full opacity-20 dark:opacity-55 blur-3xl"
          style={{ background: 'radial-gradient(circle, #262262 0%, transparent 72%)' }}
        />
        <div
          className="absolute -bottom-32 -right-24 w-[38rem] h-[38rem] rounded-full opacity-22 dark:opacity-35 blur-3xl"
          style={{ background: 'radial-gradient(circle, #f16623 0%, transparent 70%)' }}
        />
        <div
          className="absolute -bottom-28 -left-24 w-[34rem] h-[34rem] rounded-full opacity-18 dark:opacity-50 blur-3xl"
          style={{ background: 'radial-gradient(circle, #262262 0%, transparent 72%)' }}
        />

        {/* Micro Warp-Weft Texture Sheen */}
        <div className="absolute inset-0 bg-loom-pattern opacity-45 dark:opacity-40 mix-blend-multiply dark:mix-blend-screen" />
      </div>

      {/* Application Content Layer */}
      <div className="relative z-10 w-full min-h-screen flex flex-col">
        {children}
      </div>
    </div>
  );
};
