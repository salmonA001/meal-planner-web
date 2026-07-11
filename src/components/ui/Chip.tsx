'use client';

import { forwardRef, ButtonHTMLAttributes } from 'react';
import { clsx } from 'clsx';

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  disabled?: boolean;
}

export const Chip = forwardRef<HTMLButtonElement, ChipProps>(
  ({ selected = false, disabled = false, className, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={clsx(
          'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium',
          'border transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]',
          'disabled:opacity-50 disabled:pointer-events-none',
          selected
            ? 'bg-primary text-white border-primary shadow-sm'
            : 'bg-surface border-border text-text hover:bg-surfaceAlt',
          className
        )}
        disabled={disabled}
        {...props}
      >
        {children}
      </button>
    );
  }
);

Chip.displayName = 'Chip';