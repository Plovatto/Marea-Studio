import type { ComponentProps } from 'react';

const variants = {
  primary: 'bg-action text-on-action border-action',
  secondary: 'bg-surface text-ink border-line',
} as const;

type ButtonProps = Omit<ComponentProps<'button'>, 'className'> & {
  variant?: keyof typeof variants;
};

export function Button({ variant = 'primary', type = 'button', ...button }: Readonly<ButtonProps>) {
  return (
    <button
      {...button}
      type={type}
      className={`rounded-lg border px-4 py-2 font-semibold disabled:opacity-50 ${variants[variant]}`}
    />
  );
}
