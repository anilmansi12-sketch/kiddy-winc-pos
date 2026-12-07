'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { loadStoreAsync, isSharedMode, deleteBill, getLastSupabaseError } from '../lib/store';
import type { StoreData } from '../lib/types';
import { inr, todayISO, isSameDay } from '../lib/billing';

export default function Dashboard() {
  const [data, setData] = useState<StoreData | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loadErr, setLoadErr] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  useEffect(() => { loadStoreAsync().then((d) => { setData(d); setLoadErr(getLastSupabaseError() ?? ''); }); }, []);
  if (!data) return <p>Loading…</p>;

  async function onDeleteBill(billId: string, billNo: string) {
    if (!window.confirm('Delete this bill? Stock will be restored')) return;
    setDeletingId(billId);
    setErr('');
    setMsg('');
    try {
      const result = await deleteBill(data!, billId);
      setData(result.data);
      if (result.stockRestored) {
        setMsg(`Bill ${billNo} deleted. Stock restored and Today's Sales updated.`);
      } else {
        setMsg(`Bill ${billNo} deleted, but stock could not be restored automatically (${result.stockError ?? 'check Inventory'}). Today's Sales updated.`);
      }
    } catch (e) {
      // A failed delete is shown in a red box with the real reason —
      // it used to fail silently with only a small grey line.
      console.error('Delete bill failed:', e);
      setErr(e instanceof Error ? e.message : 'Could not delete the bill — please try again.');
    } finally {
      setDeletingId(null);
    }
  }
  const today = todayISO();
  const todaysBills = data.bills.filter((b) => isSameDay(b.date, today));
  const todaysSales = todaysBills.reduce((s, b) => s + b.total, 0);
  const stock = data.variants.reduce((s, v) => s + v.quantity, 0);
  return (
    <div>
      <h1>Dashboard</h1>
      <p className="muted">KIDDY WINC POS — Kidswear &amp; Womenswear. Today: {today}</p>
      <p className="muted">{isSharedMode() ? '✅ Shared database (Supabase) — this phone and the other phone see the same bills and stock.' : '⚠️ Local only — data is on this phone only. Set up Supabase (see README) to share bills and stock with the second phone.'} <button className="btn small secondary" onClick={() => loadStoreAsync().then((d) => { setData(d); setLoadErr(getLastSupabaseError() ?? ''); })}>Refresh data</button></p>
      {isSharedMode() && loadErr && <p className="error-box">⚠️ Supabase could not be reached, so the data shown below is local only, not the shared database ({loadErr}). If it says “Invalid path specified in request URL”, check .env.local: NEXT_PUBLIC_SUPABASE_URL must be just https://&lt;your-project-ref&gt;.supabase.co — without /rest/v1. Fix it, restart npm run dev, and Refresh data.</p>}
      <p className="muted">Today&apos;s Sales counts only today&apos;s bills (midnight to midnight, local time) — it resets to ₹0 automatically each new day, no manual reset needed.</p>
      {msg && <p className="muted">{msg}</p>}
      {err && <p className="error-box">{err}</p>}
      <div className="grid4">
        <div className="stat"><span>Today&apos;s Sales</span><b>{inr(todaysSales)}</b></div>
        <div className="stat"><span>Bills Generated</span><b>{data.bills.length} total · {todaysBills.length} today</b></div>
        <div className="stat"><span>Total Products</span><b>{data.products.length}</b></div>
        <div className="stat"><span>Available Stock</span><b>{stock} pcs</b></div>
      </div>
      <div className="card">
        <h2>Quick actions</h2>
        <div className="row">
          <Link className="btn" href="/bill">New Bill</Link>
          <Link className="btn secondary" href="/products">Products</Link>
          <Link className="btn secondary" href="/qr">QR Generator</Link>
          <Link className="btn secondary" href="/inventory">Inventory</Link>
          <Link className="btn secondary" href="/stock-in">Stock In</Link>
          <Link className="btn secondary" href="/customers">Customers</Link>
          <Link className="btn secondary" href="/reports">Sales Reports</Link>
          <Link className="btn secondary" href="/returns">Returns</Link>
        </div>
      </div>
      <div className="card">
        <h2>Recent bills</h2>
        {data.bills.length === 0 ? <p className="muted">No bills yet.</p> : (
          <table><thead><tr><th>Bill No</th><th>Customer</th><th>Total</th><th>Payment</th><th>Date</th><th></th></tr></thead>
          <tbody>{data.bills.slice(0, 8).map((b) => <tr key={b.id}><td>{b.billNo}</td><td>{b.customerName || 'Walk-in'}</td><td>{inr(b.total)}</td><td>{b.paymentMethod}</td><td>{new Date(b.date).toLocaleString('en-IN')}</td><td><button className="btn small danger" disabled={deletingId === b.id} onClick={() => onDeleteBill(b.id, b.billNo)}>Delete</button></td></tr>)}</tbody></table>
        )}
      </div>
    </div>
  );
}
