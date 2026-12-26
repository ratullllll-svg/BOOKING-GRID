import React, { useEffect } from 'react';
import { useAnimatedPresence } from '../hooks/useAnimatedPresence';
import { MODAL_SPRING_ENTER_MS, MODAL_SPRING_EXIT_MS } from '../utils/modalTransition';

interface GlassModalProps {
  open: boolean;
  onClose: () => void;
  ariaLabel: string;
  maxWidthClass?: string;
  panelClassName?: string;
  children: React.ReactNode;
}

export const GlassModal: React.FC<GlassModalProps> = ({
  open,
  onClose,
  ariaLabel,
  maxWidthClass = 'max-w-4xl',
  panelClassName = '',
  children,
}) => {
  const { mounted, isClosing } = useAnimatedPresence(
    open,
    MODAL_SPRING_EXIT_MS,
    MODAL_SPRING_ENTER_MS
  );

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!mounted) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isClosing) {
          onClose();
        }
      }}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop-glass ${
        isClosing
          ? 'modal-backdrop-exit pointer-events-none'
          : 'modal-backdrop-enter'
      }`}
    >
      <div
        className={`liquid-glass-modal rounded-[26px] w-full overflow-hidden ${maxWidthClass} ${panelClassName} ${
          isClosing
            ? 'modal-spring-exit pointer-events-none'
            : 'modal-spring-enter'
        }`}
      >
        {children}
      </div>
    </div>
  );
};
