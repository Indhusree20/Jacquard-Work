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
      className={`bg-white dark:bg-slate-900/90 rounded-2xl border border-stone-200/85 dark:border-slate-800/90 shadow-craft-xs dark:shadow-slate-950/50 overflow-hidden transition-all duration-200 ${
        hoverEffect ? 'hover:shadow-craft hover:border-indigo-200 dark:hover:border-indigo-500/40 hover:-translate-y-0.5' : ''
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
  <div className={`p-5 sm:p-6 border-b border-stone-100/90 dark:border-slate-800/90 flex items-start justify-between gap-4 bg-stone-50/40 dark:bg-slate-800/30 ${className}`}>
    <div>
      <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 tracking-tight leading-snug">{title}</h3>
      {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">{subtitle}</p>}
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
  <div className={`px-5 py-4 sm:px-6 bg-stone-50/70 dark:bg-slate-800/40 border-t border-stone-100 dark:border-slate-800/90 flex items-center justify-between gap-4 text-slate-700 dark:text-slate-300 ${className}`}>
    {children}
  </div>
);
