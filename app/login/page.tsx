'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { checkLogin, isLoggedIn, login, DEFAULT_USERNAME, DEFAULT_PASSWORD } from '../../lib/auth';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');

  // Already logged in? Go straight to the Dashboard.
  useEffect(() => { if (isLoggedIn()) router.replace('/'); }, [router]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim() || !password) { setError('Enter username and password.'); return; }
    if (!checkLogin(username, password)) { setError('Wrong username or password. Try again.'); return; }
    login();
    router.push('/');
    router.refresh();
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <h1>KIDDY WINC</h1>
        <p className="login-sub">POS — Kidswear &amp; Womenswear</p>
        <p className="muted">Retail Billing &amp; Inventory Management</p>
        <form onSubmit={submit}>
          <div style={{ marginTop: 16 }}>
            <label>Username</label>
            <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" autoComplete="username" autoFocus />
          </div>
          <div style={{ marginTop: 12 }}>
            <label>Password</label>
            <input type={showPw ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" autoComplete="current-password" />
            <label style={{ fontWeight: 400, marginTop: 6 }}>
              <input type="checkbox" checked={showPw} onChange={(e) => setShowPw(e.target.checked)} style={{ width: 'auto' }} /> Show password
            </label>
          </div>
          {error && <p className="login-error">{error}</p>}
          <button className="btn login-btn" type="submit">Log in</button>
        </form>
        <p className="muted login-hint">Default login — Username: <b>{DEFAULT_USERNAME}</b> · Password: <b>{DEFAULT_PASSWORD}</b><br />Change it later from the sidebar: Change password.</p>
      </div>
    </div>
  );
}
