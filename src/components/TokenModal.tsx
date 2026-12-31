import React, { useEffect, useRef, useState } from 'react';
import type { CopyDict } from '../lib/i18n.ts';
import { CloseIcon, KeyIcon } from './Icons.tsx';

interface TokenModalProps {
  open: boolean;
  initialToken: string;
  copy: CopyDict;
  onSave: (token: string) => void;
  onClose: () => void;
}

export const TokenModal: React.FC<TokenModalProps> = ({
  open,
  initialToken,
  copy,
  onSave,
  onClose,
}) => {
  const [value, setValue] = useState(initialToken);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setValue(initialToken);
  }, [initialToken, open]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(20, 19, 17, 0.6)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="token-modal-title"
      onClick={onClose}
    >
      <div
        className="keyline-frame w-full max-w-lg rounded-xl p-6 sm:p-7 poster-elevation"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <KeyIcon className="w-5 h-5 shrink-0 text-[var(--accent)]" />
            <h2 id="token-modal-title" className="font-display text-2xl sm:text-3xl leading-tight">
              {copy.tokenModalTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="btn-secondary flex items-center justify-center w-11 h-11 shrink-0"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-4 text-sm sm:text-base leading-relaxed text-[var(--ink-secondary)]">
          {copy.tokenModalDesc}
        </p>

        <form
          className="mt-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            onSave(value.trim());
            onClose();
          }}
        >
          <div>
            <label htmlFor="unstash-token-input" className="block font-mono-data text-xs mb-2 text-[var(--ink-secondary)]">
              GITHUB PERSONAL ACCESS TOKEN
            </label>
            <input
              ref={inputRef}
              id="unstash-token-input"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={copy.tokenPlaceholder}
              className="input-archival font-mono-data w-full px-3.5 text-sm"
            />
          </div>

          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            {copy.tokenNote}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {initialToken ? (
              <button
                type="button"
                onClick={() => {
                  onSave('');
                  setValue('');
                  onClose();
                }}
                className="btn-secondary px-4 text-sm"
              >
                {copy.tokenClear}
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2.5 ml-auto">
              <button type="button" onClick={onClose} className="btn-secondary px-4 text-sm">
                Batal
              </button>
              <button type="submit" className="btn-primary px-5 text-sm">
                {copy.tokenSave}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
