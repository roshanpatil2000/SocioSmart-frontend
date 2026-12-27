'use client';

import {
  forwardRef,
  memo,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/utils';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'danger'
  | 'ghost'
  | 'outline';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  loading?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#0f766e] text-white hover:bg-[#0d655f] border border-transparent shadow-sm',
  secondary:
    'bg-slate-100 text-slate-800 hover:bg-slate-200 border border-transparent',
  danger:
    'bg-red-600 text-white hover:bg-red-700 border border-transparent shadow-sm',
  ghost:
    'bg-transparent text-slate-700 hover:bg-slate-100 border border-transparent',
  outline:
    'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-md',
  md: 'h-9 px-4 text-xs sm:text-sm gap-2 rounded-lg',
  lg: 'h-11 px-5 text-sm gap-2 rounded-lg',
  icon: 'h-9 w-9 p-0 rounded-lg',
};

const SPINNER_COLOR: Record<ButtonVariant, string> = {
  primary: 'border-white/30 border-t-white',
  danger: 'border-white/30 border-t-white',
  secondary: 'border-[#0f766e]/25 border-t-[#0f766e]',
  ghost: 'border-[#0f766e]/25 border-t-[#0f766e]',
  outline: 'border-[#0f766e]/25 border-t-[#0f766e]',
};

export const Button = memo(
  forwardRef<HTMLButtonElement, ButtonProps>(function Button(
    {
      variant = 'primary',
      size = 'md',
      leftIcon,
      rightIcon,
      loading = false,
      disabled = false,
      type = 'button',
      className,
      children,
      ...props
    },
    ref,
  ) {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={cn(
          'inline-flex shrink-0 items-center justify-center whitespace-nowrap font-semibold transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e]/50 focus-visible:ring-offset-1',
          'disabled:cursor-not-allowed disabled:opacity-55',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className,
        )}
        {...props}
      >
        {loading ? (
          <span
            aria-hidden="true"
            className={cn(
              'h-3.5 w-3.5 animate-spin rounded-full border-2',
              SPINNER_COLOR[variant],
            )}
          />
        ) : (
          leftIcon && (
            <span className="inline-flex shrink-0 items-center">
              {leftIcon}
            </span>
          )
        )}
        {children}
        {!loading && rightIcon && (
          <span className="inline-flex shrink-0 items-center">{rightIcon}</span>
        )}
      </button>
    );
  }),
);
