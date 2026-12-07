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
          className={`relative transform overflow-hidden rounded-2xl bg-[#f3eadf] dark:bg-[#41151b] text-left shadow-2xl transition-all my-8 w-full ${maxWidthClasses[maxWidth]} border border-[#C7B7A3] dark:border-[#6D2932] animate-in fade-in zoom-in-95 duration-150`}
        >
          <div className="h-[3px] w-full bg-thari-gradient" />
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#C7B7A3]/70 dark:border-[#6D2932] px-6 py-4.5 bg-[#E8D8C4] dark:bg-[#561C24]">
            <h3 className="text-lg font-bold text-[#561C24] dark:text-[#E8D8C4]">{title}</h3>
            <button
              onClick={onClose}
              className="rounded-lg p-1 text-[#561C24]/70 dark:text-[#E8D8C4]/80 hover:bg-[#C7B7A3]/45 dark:hover:bg-[#6D2932] transition-colors cursor-pointer"
            >
              <span className="text-xl leading-none">✕</span>
            </button>
          </div>

          {/* Content */}
          <div className="p-6 max-h-[75vh] overflow-y-auto text-[#561C24] dark:text-[#E8D8C4]">{children}</div>

          {/* Footer */}
          {footer && (
            <div className="flex items-center justify-end gap-3 border-t border-[#C7B7A3]/70 dark:border-[#6D2932] bg-[#E8D8C4]/75 dark:bg-[#2e0d12] px-6 py-4">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
