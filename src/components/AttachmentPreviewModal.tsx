import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Download, X } from 'lucide-react';
import type { AttachmentBlob } from '../types';

interface AttachmentPreviewModalProps {
  open: boolean;
  title: string;
  fileName: string;
  blob: AttachmentBlob | null;
  onClose: () => void;
}

const APPLE_SPRING = {
  type: 'spring' as const,
  stiffness: 400,
  damping: 32,
  mass: 0.85,
};

export const AttachmentPreviewModal: React.FC<AttachmentPreviewModalProps> = ({
  open,
  title,
  fileName,
  blob,
  onClose,
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Document Preview"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-4"
        >
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 0, scale: 0.95, y: 12 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: 8 }
            }
            transition={prefersReducedMotion ? { duration: 0.01 } : APPLE_SPRING}
            className="liquid-glass-strong rounded-[26px] max-w-4xl w-full h-[82vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-3 border-b border-slate-900/8 flex items-center justify-between bg-white/45">
              <span className="text-xs font-mono font-bold text-slate-800 truncate">{title}</span>
              <div className="flex items-center gap-2">
                {blob?.dataUrl && (
                  <a
                    href={blob.dataUrl}
                    download={fileName}
                    className="px-3.5 py-1.5 mac-btn-primary text-xs font-semibold rounded-full flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                )}
                <button
                  type="button"
                  aria-label="Close document preview"
                  onClick={onClose}
                  className="w-7 h-7 rounded-full mac-btn-glass flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-100/75 flex items-center justify-center overflow-auto p-5">
              {blob?.dataUrl ? (
                blob.type.startsWith('image/') ? (
                  <img
                    src={blob.dataUrl}
                    alt={fileName}
                    className="max-h-full max-w-full object-contain rounded-2xl shadow-lg"
                  />
                ) : blob.type === 'application/pdf' ? (
                  <iframe
                    src={blob.dataUrl}
                    title={fileName}
                    className="w-full h-full rounded-2xl border border-slate-200 bg-white shadow-sm"
                  />
                ) : (
                  <div className="liquid-glass p-7 rounded-[22px] text-center">
                    <p className="font-bold text-sm text-slate-900">{fileName}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Click Download above to open this file.
                    </p>
                  </div>
                )
              ) : (
                <div className="liquid-glass p-7 rounded-[22px] text-center max-w-md">
                  <p className="font-bold text-sm text-slate-900">{fileName}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Demo file placeholder. Click Replace in the panel to attach a real PDF, Excel, or
                    image file.
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
