import type { ReactNode } from 'react';
import '../../globals.css';

export default function SharedBookLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-stone-50 text-stone-900 antialiased">{children}</body>
    </html>
  );
}
