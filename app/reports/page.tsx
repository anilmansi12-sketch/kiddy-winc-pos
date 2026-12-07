'use client';
import { useEffect, useState } from 'react';
import { loadStoreAsync, deleteBill } from '../../lib/store';
import type { StoreData } from '../../lib/types';
import { inr, todayISO, currentMonthISO, isSameDay, isSameMonth } from '../../lib/billing';

export default function ReportsPage() {
  const [data, setData] = useState<StoreData | null>(null);
  const [month, setMonth] = useState(currentMonthISO());
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  useEffect(() => { loadStoreAsync().then(setData); }, []);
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
  const todays = data.bills.filter((b) => isSameDay(b.date, today));
  const monthly = data.bills.filter((b) => isSameMonth(b.date, month));
  const totalSales = data.bills.reduce((s, b) => s + b.total, 0);
  const cash = data.bills.filter((b) => b.paymentMethod === 'Cash').reduce((s, b) => s + b.total, 0);
  const upi = data.bills.filter((b) => b.paymentMethod === 'UPI').reduce((s, b) => s + b.total, 0);
  const discountTotal = data.bills.reduce((s, b) => s + b.totalDiscount, 0);
  // Product-wise
  const byProduct = new Map<string, { qty: number; total: number }>();
  const byCategory = new Map<string, { qty: number; total: number }>();
  for (const b of data.bills) for (const it of b.items) {
    const p = byProduct.get(it.name) || { qty: 0, total: 0 }; p.qty += it.qty; p.total += it.lineTotal; byProduct.set(it.name, p);
    const c = byCategory.get(it.category) || { qty: 0, total: 0 }; c.qty += it.qty; c.total += it.lineTotal; byCategory.set(it.category, c);
  }
  const topProducts = [...byProduct.entries()].sort((a, b) => b[1].total - a[1].total);
  return (
    <div>
      <h1>Sales Reports</h1>
      <div className="grid4">
        <div className="stat"><span>Today&apos;s Sales</span><b>{inr(todays.reduce((s, b) => s + b.total, 0))}</b><span className="muted">{todays.length} bills today</span></div>
        <div className="stat"><span>Monthly Sales ({month})</span><b>{inr(monthly.reduce((s, b) => s + b.total, 0))}</b><span className="muted">{monthly.length} bills</span></div>
        <div className="stat"><span>Total Sales</span><b>{inr(totalSales)}</b><span className="muted">{data.bills.length} bills total</span></div>
        <div className="stat"><span>Total Collection</span><b>{inr(cash + upi)}</b><span className="muted">Cash {inr(cash)} · UPI {inr(upi)}</span></div>
      </div>
      <div className="card">
        <label>Month</label><input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        <p>Discounts given (all time): <b>-{inr(discountTotal)}</b> · Cash sales: <b>{inr(cash)}</b> · UPI sales: <b>{inr(upi)}</b></p>
      </div>
      <div className="card">
        <h2>Product-wise sales (best sellers first)</h2>
        <table><thead><tr><th>Product</th><th>Qty sold</th><th>Total</th></tr></thead><tbody>{topProducts.map(([name, v]) => <tr key={name}><td>{name}</td><td>{v.qty}</td><td>{inr(v.total)}</td></tr>)}</tbody></table>
        {topProducts.length === 0 && <p className="muted">No sales yet.</p>}
      </div>
      <div className="card">
        <h2>Category-wise sales</h2>
        <table><thead><tr><th>Category</th><th>Qty sold</th><th>Total</th></tr></thead><tbody>{[...byCategory.entries()].map(([name, v]) => <tr key={name}><td>{name}</td><td>{v.qty}</td><td>{inr(v.total)}</td></tr>)}</tbody></table>
      </div>
      <div className="card">
        <h2>Daily sales</h2>
        <p className="muted">Today&apos;s Sales above counts only today&apos;s bills (midnight to midnight, local time) and resets to ₹0 automatically each new day. Deleting a bill removes it from every total here and restores its stock.</p>
        {msg && <p className="muted">{msg}</p>}
        {err && <p className="error-box">{err}</p>}
        <table><thead><tr><th>Bill No</th><th>Customer</th><th>Total</th><th>Discount</th><th>Payment</th><th>Date</th><th></th></tr></thead><tbody>{data.bills.map((b) => <tr key={b.id}><td>{b.billNo}</td><td>{b.customerName || 'Walk-in'}</td><td>{inr(b.total)}</td><td>{inr(b.totalDiscount)}</td><td>{b.paymentMethod}</td><td>{new Date(b.date).toLocaleString('en-IN')}</td><td><button className="btn small danger" disabled={deletingId === b.id} onClick={() => onDeleteBill(b.id, b.billNo)}>Delete</button></td></tr>)}</tbody></table>
      </div>
    </div>
  );
}
