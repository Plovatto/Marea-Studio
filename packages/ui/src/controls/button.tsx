import type { ComponentProps } from 'react';

const variants = {
  primary: 'bg-action text-on-action border-action',
  secondary: 'bg-surface text-ink border-line',
} as const;

const sizes = {
  md: 'rounded-lg px-4 py-2',
  sm: 'rounded-lg px-2 py-1 text-sm',
  bar: 'h-[39px] rounded-[11px] px-4 text-[13.5px]',
} as const;

type ButtonProps = Omit<ComponentProps<'button'>, 'className'> & {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
};

export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  ...button
}: Readonly<ButtonProps>) {
  return (
    <button
      {...button}
      type={type}
      className={`border font-semibold disabled:opacity-50 ${sizes[size]} ${variants[variant]} ${size === 'bar' && variant === 'primary' ? 'shadow-[0_6px_16px_rgba(14,110,120,0.35)]' : ''}`}
    />
  );
}
