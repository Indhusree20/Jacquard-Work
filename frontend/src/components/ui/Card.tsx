import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  hoverEffect?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  hoverEffect = false,
  ...props
}) => {
  return (
    <div
      className={`bg-white/95 dark:bg-[#191642]/92 backdrop-blur-sm rounded-2xl border border-royal-100/90 dark:border-royal-700/65 shadow-craft-xs dark:shadow-royal-950/60 overflow-hidden transition-all duration-200 ${
        hoverEffect ? 'hover:shadow-craft-hover hover:border-sunset-300/80 dark:hover:border-sunset-500/50 hover:-translate-y-0.5' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader: React.FC<{
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, action, className = '' }) => (
  <div className={`p-5 sm:p-6 border-b border-royal-100/80 dark:border-royal-700/60 flex items-start justify-between gap-4 bg-gradient-to-r from-royal-50/40 via-white to-sunset-50/30 dark:from-royal-900/50 dark:via-[#191642] dark:to-sunset-950/20 ${className}`}>
    <div>
      <h3 className="text-base sm:text-lg font-black text-royal-950 dark:text-white tracking-tight leading-snug">{title}</h3>
      {subtitle && <p className="text-xs text-slate-500 dark:text-slate-300/80 mt-1 leading-relaxed">{subtitle}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const CardContent: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`p-5 sm:p-6 text-slate-800 dark:text-slate-200 ${className}`}>{children}</div>
);

export const CardFooter: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`px-5 py-4 sm:px-6 bg-royal-50/40 dark:bg-royal-950/50 border-t border-royal-100/80 dark:border-royal-800/80 flex items-center justify-between gap-4 text-slate-700 dark:text-slate-300 ${className}`}>
    {children}
  </div>
);
