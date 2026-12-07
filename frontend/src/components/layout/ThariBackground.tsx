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
  // Clear watermark visibility presets (scaled so the loom workshop image stands out cleanly)
  const opacityConfig = {
    subtle: 'opacity-[0.18] sm:opacity-[0.20] lg:opacity-[0.22] dark:opacity-[0.16]',
    default: 'opacity-[0.22] sm:opacity-[0.25] lg:opacity-[0.28] dark:opacity-[0.20]',
    login: 'opacity-[0.24] sm:opacity-[0.28] lg:opacity-[0.30] dark:opacity-[0.22]',
    dense: 'opacity-[0.16] sm:opacity-[0.18] lg:opacity-[0.20] dark:opacity-[0.14]'
  }[intensity];

  return (
    <div className={`relative min-h-screen w-full bg-[#E8D8C4] text-black dark:bg-[#2e0d12] dark:text-[#E8D8C4] transition-colors duration-300 ${className}`}>
      {/* Fixed Full-Page Thari Background Watermark Layer */}
      <div
        className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden"
        aria-hidden="true"
      >
        {/* Coffee Palette Base Gradient */}
        <div
          className="absolute inset-0 bg-[#E8D8C4] dark:bg-[#2e0d12]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 12% 10%, rgba(199, 183, 163, 0.45) 0%, transparent 45%), radial-gradient(circle at 88% 88%, rgba(109, 41, 50, 0.16) 0%, transparent 48%)'
          }}
        />

        {/* Real High-Resolution Handloom Watermark Background Image (visible ABOVE base gradient, never covered by solid overlays) */}
        <img
          src={src}
          alt=""
          loading="eager"
          className={`relative w-full h-full object-cover object-center ${opacityConfig} transition-opacity duration-700 filter sepia-[0.25] contrast-[1.06] mix-blend-multiply dark:mix-blend-soft-light dark:brightness-95`}
          onError={(e) => {
            const target = e.currentTarget;
            if (target.src !== `${window.location.origin}/thari-background.webp`) {
              target.src = '/thari-background.webp';
            }
          }}
        />

        {/* Subtle Edge Vignette Only (keeps center watermark clear and text readable) */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#E8D8C4]/35 via-transparent to-[#C7B7A3]/35 dark:from-[#2e0d12]/45 dark:via-transparent dark:to-[#561C24]/45" />
      </div>

      {/* Application Content Layer */}
      <div className="relative z-10 w-full min-h-screen flex flex-col">
        {children}
      </div>
    </div>
  );
};
