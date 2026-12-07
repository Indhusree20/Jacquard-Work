import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, leftIcon, rightIcon, className = '', id, required, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]/g, '-') : undefined);

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-bold text-black dark:text-[#E8D8C4] uppercase tracking-wider">
            <span>{label}</span>
            {required && <span className="text-red-500 dark:text-red-400 ml-1 font-bold">*</span>}
          </label>
        )}
        <div className="relative rounded-xl shadow-2xs">
          {leftIcon && (
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 dark:text-slate-500">
              {leftIcon}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            required={required}
            className={`block w-full rounded-xl border text-sm font-medium transition-all py-2.5 ${
              leftIcon ? 'pl-10' : 'pl-3.5'
            } ${rightIcon ? 'pr-10' : 'pr-3.5'} ${
              error
                ? 'border-red-500 text-red-950 dark:text-red-200 focus:ring-2 focus:ring-red-500/20 focus:border-red-600 bg-red-50/30 dark:bg-red-950/30'
                : 'border-[#C7B7A3] dark:border-[#6D2932] text-[#561C24] dark:text-[#E8D8C4] bg-[#f7efe4] dark:bg-[#3a1218] hover:border-[#6D2932] dark:hover:border-[#C7B7A3]/60 focus:outline-none focus:ring-2 focus:ring-[#6D2932]/25 focus:border-[#561C24] dark:focus:border-[#C7B7A3] focus:bg-[#f7efe4] dark:focus:bg-[#3a1218] placeholder:text-[#561C24]/45 dark:placeholder:text-[#C7B7A3]/70'
            } ${className}`}
            {...props}
          />
          {rightIcon && (
            <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-slate-400 dark:text-slate-500">
              {rightIcon}
            </div>
          )}
        </div>
        {error ? (
          <p className="text-xs text-red-600 dark:text-red-400 font-semibold">{error}</p>
        ) : helperText ? (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
