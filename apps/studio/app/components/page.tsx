import { MareaLogo } from '@marea/ui';
import type { ReactNode } from 'react';

export function Page({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <main className="mx-auto grid max-w-sm gap-6 px-4 py-16">
      <MareaLogo />
      {children}
    </main>
  );
}
