'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { changePassword, logout } from '../lib/auth';

const LINKS = [
  { href: '/', label: 'Dashboard' },
  { href: '/products', label: 'Products' },
  { href: '/qr', label: 'QR Generator' },
  { href: '/bill', label: 'New Bill' },
  { href: '/inventory', label: 'Inventory' },
  { href: '/stock-in', label: 'Stock In' },
  { href: '/customers', label: 'Customers' },
  { href: '/reports', label: 'Sales Reports' },
  { href: '/returns', label: 'Returns & Exchanges' },
];

export default function Sidebar() {
  const path = usePathname();
  const router = useRouter();
  const [showPw, setShowPw] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pwMsg, setPwMsg] = useState('');

  function doLogout() {
    logout();
    router.push('/login');
    router.refresh();
  }

  function doChangePassword() {
    const err = changePassword(current, next, confirm);
    if (err) { setPwMsg(err); return; }
    setPwMsg('Password changed. Use the new password next time you log in.');
    setCurrent(''); setNext(''); setConfirm('');
  }

  return (
    <aside className="sidebar">
      <h1>KIDDY WINC</h1>
      <p>POS — Kidswear &amp; Womenswear</p>
      <nav>
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={path === l.href ? 'active' : ''}>{l.label}</Link>
        ))}
      </nav>
      <p style={{ marginTop: 20, fontSize: 12 }}>WhatsApp Bill Sharing is inside New Bill, after payment.</p>

      <div className="sidebar-pw">
        <button className="sidebar-link-btn" onClick={() => { setShowPw(!showPw); setPwMsg(''); }}>
          {showPw ? 'Hide change password ▲' : 'Change password ▼'}
        </button>
        {showPw && (
          <div style={{ marginTop: 8 }}>
            <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="Current password" />
            <input type="password" value={next} onChange={(e) => setNext(e.target.value)} placeholder="New password" style={{ marginTop: 6 }} />
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Confirm new password" style={{ marginTop: 6 }} />
            <button className="btn small" style={{ marginTop: 8, width: '100%' }} onClick={doChangePassword}>Save new password</button>
            {pwMsg && <p style={{ fontSize: 12, marginTop: 6, color: '#ffe9a8' }}>{pwMsg}</p>}
          </div>
        )}
      </div>

      <button className="btn logout-btn" onClick={doLogout}>Log out</button>
    </aside>
  );
}
