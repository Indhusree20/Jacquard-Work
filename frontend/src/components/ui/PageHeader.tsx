import React from 'react';
import { ThariWatermark } from './ThariWatermark';

interface PageHeaderProps {
  badge?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  withLoomWatermark?: boolean;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  badge,
  title,
  subtitle,
  actions,
  className = '',
  withLoomWatermark = true
}) => {
  return (
    <div
      className={`relative bg-[#f3eadf]/96 dark:bg-[#41151b]/95 backdrop-blur-sm rounded-2xl p-6 sm:p-7 border border-[#C7B7A3] dark:border-[#6D2932] shadow-craft overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${className}`}
    >
      <div className="absolute top-0 inset-x-0 h-[3px] bg-thari-gradient" />
      <div
        className="absolute -right-14 -top-14 w-44 h-44 rounded-full opacity-18 dark:opacity-25 blur-2xl pointer-events-none"
        style={{ background: 'radial-gradient(circle, #6D2932 0%, transparent 70%)' }}
      />
      {withLoomWatermark && (
        <ThariWatermark
          variant="shuttle-threads"
          position="header-right"
          size="sm"
          opacity={0.04}
          className="-mr-6 -mt-6"
        />
      )}

      <div className="relative z-10 space-y-1.5 max-w-2xl">
        {badge && (
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#E8D8C4] dark:bg-[#561C24] border border-[#C7B7A3] dark:border-[#6D2932] text-[11px] font-extrabold text-[#561C24] dark:text-[#E8D8C4]">
            {badge}
          </div>
        )}
        <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-[#561C24] dark:text-[#E8D8C4] tracking-tight leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs sm:text-sm text-[#561C24]/75 dark:text-[#C7B7A3] leading-relaxed">{subtitle}</p>
        )}
      </div>

      {actions && (
        <div className="relative z-10 flex flex-wrap items-center gap-2.5 shrink-0 self-start sm:self-center">
          {actions}
        </div>
      )}
    </div>
  );
};
