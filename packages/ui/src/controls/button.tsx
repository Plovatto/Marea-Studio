import type { ComponentProps } from 'react';

const variants = {
  primary: 'bg-action text-on-action border-action',
  secondary: 'bg-surface text-ink border-line',
} as const;

const sizes = { md: 'px-4 py-2', sm: 'px-2 py-1 text-sm' } as const;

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
      className={`rounded-lg border font-semibold disabled:opacity-50 ${sizes[size]} ${variants[variant]}`}
    />
  );
}
