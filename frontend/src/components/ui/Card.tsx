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
      className={`bg-[#f3eadf]/96 dark:bg-[#41151b]/95 backdrop-blur-sm rounded-2xl border border-[#C7B7A3] dark:border-[#6D2932]/85 shadow-craft-xs overflow-hidden transition-all duration-200 ${
        hoverEffect ? 'hover:shadow-craft-hover hover:border-[#6D2932] dark:hover:border-[#C7B7A3]/60 hover:-translate-y-0.5' : ''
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
  <div className={`p-5 sm:p-6 border-b border-[#C7B7A3]/70 dark:border-[#6D2932] flex items-start justify-between gap-4 bg-[#E8D8C4]/70 dark:bg-[#561C24]/70 ${className}`}>
    <div>
      <h3 className="text-base sm:text-lg font-black text-[#561C24] dark:text-[#E8D8C4] tracking-tight leading-snug">{title}</h3>
      {subtitle && <p className="text-xs text-[#561C24]/70 dark:text-[#C7B7A3] mt-1 leading-relaxed">{subtitle}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const CardContent: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`p-5 sm:p-6 text-[#561C24] dark:text-[#E8D8C4] ${className}`}>{children}</div>
);

export const CardFooter: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`px-5 py-4 sm:px-6 bg-[#E8D8C4]/65 dark:bg-[#2e0d12]/70 border-t border-[#C7B7A3]/70 dark:border-[#6D2932] flex items-center justify-between gap-4 text-[#561C24]/85 dark:text-[#E8D8C4]/85 ${className}`}>
    {children}
  </div>
);
