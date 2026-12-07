import React, { useEffect } from 'react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  footer,
  maxWidth = 'lg'
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const maxWidthClasses: Record<string, string> = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl'
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-screen items-center justify-center p-4 text-center sm:p-0">
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />

        <div
          className={`relative transform overflow-hidden rounded-2xl bg-white dark:bg-[#191642] text-left shadow-2xl transition-all my-8 w-full ${maxWidthClasses[maxWidth]} border border-royal-100 dark:border-royal-700/80 animate-in fade-in zoom-in-95 duration-150`}
        >
          <div className="h-[3px] w-full bg-thari-gradient" />
          {/* Header */}
          <div className="flex items-center justify-between border-b border-royal-100 dark:border-royal-800 px-6 py-4.5 bg-gradient-to-r from-royal-50/60 to-sunset-50/40 dark:from-royal-900/60 dark:to-sunset-950/30">
            <h3 className="text-lg font-bold text-royal-950 dark:text-white">{title}</h3>
            <button
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-royal-100/70 dark:hover:bg-royal-800 hover:text-royal-900 dark:hover:text-white transition-colors"
            >
              <span className="text-xl leading-none">✕</span>
            </button>
          </div>

          {/* Content */}
          <div className="p-6 max-h-[75vh] overflow-y-auto text-slate-800 dark:text-slate-200">{children}</div>

          {/* Footer */}
          {footer && (
            <div className="flex items-center justify-end gap-3 border-t border-royal-100 dark:border-royal-800 bg-royal-50/40 dark:bg-royal-950/40 px-6 py-4">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
