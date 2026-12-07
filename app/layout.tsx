import './globals.css';
import AppShell from '../components/AppShell';
import type { ReactNode } from 'react';

export const metadata = { title: 'KIDDY WINC POS', description: 'Retail Billing & Inventory Management for Kidswear and Womenswear' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
