'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Sidebar from './Sidebar';
import { isLoggedIn } from '../lib/auth';
import type { ReactNode } from 'react';

// Wraps every page: hides the sidebar on /login, and protects all
// other POS pages — if not logged in, redirect to /login.
export default function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const isLoginPage = path === '/login';

  useEffect(() => {
    if (isLoginPage) { setChecked(true); return; }
    if (isLoggedIn()) { setChecked(true); return; }
    router.replace('/login');
  }, [isLoginPage, path, router]);

  if (isLoginPage) return <>{children}</>;

  if (!checked) return <p style={{ padding: 22 }}>Loading…</p>;

  return (
    <div className="layout">
      <Sidebar />
      <main className="main">{children}</main>
    </div>
  );
}
