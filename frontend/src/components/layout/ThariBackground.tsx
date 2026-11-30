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
    <div className={`relative min-h-screen w-full bg-[#faf9f6] text-stone-900 dark:bg-[#070b14] dark:text-slate-100 transition-colors duration-300 ${className}`}>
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
        <div className="absolute inset-0 bg-[#faf9f6]/72 dark:bg-[#070b14]/88 backdrop-blur-[0.2px] transition-colors duration-300" />

        {/* Vibrant Radial Gradient for Central Content Clarity & Ambience */}
        <div className="absolute inset-0 bg-radial from-white/20 dark:from-indigo-600/10 via-transparent to-stone-100/30 dark:to-slate-950/70" />

        {/* Ambient Vibrant Mesh in Dark Mode */}
        <div className="absolute inset-0 hidden dark:block bg-gradient-to-tr from-indigo-950/35 via-transparent to-amber-950/20" />

        {/* Micro Warp-Weft Texture Sheen */}
        <div className="absolute inset-0 bg-loom-pattern opacity-35 dark:opacity-30 mix-blend-multiply dark:mix-blend-screen" />
      </div>

      {/* Application Content Layer */}
      <div className="relative z-10 w-full min-h-screen flex flex-col">
        {children}
      </div>
    </div>
  );
};
