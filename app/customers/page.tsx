'use client';
import { useEffect, useState } from 'react';
import { loadStoreAsync, saveStoreAsync, customerBills, billCountForCustomer } from '../../lib/store';
import type { StoreData } from '../../lib/types';
import { uid } from '../../lib/serial';
import { inr } from '../../lib/billing';

export default function CustomersPage() {
  const [data, setData] = useState<StoreData | null>(null);
  const [q, setQ] = useState('');
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => { loadStoreAsync().then(setData); }, []);
  if (!data) return <p>Loading…</p>;
  const filtered = data.customers.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()) || c.mobile.includes(q));
  async function addCustomer() {
    if (!name.trim() || !mobile.trim()) { alert('Enter name and mobile'); return; }
    // Save against a fresh copy, not this page's snapshot: a stale
    // snapshot saved whole used to upsert a deleted bill back.
    const fresh = await loadStoreAsync();
    const next: StoreData = { ...fresh, customers: [...fresh.customers, { id: uid('c'), name: name.trim(), mobile: mobile.trim(), createdAt: new Date().toISOString() }] };
    await saveStoreAsync(next); setData(next); setName(''); setMobile('');
  }
  const sel = selected ? data.customers.find((c) => c.id === selected) : undefined;
  const history = sel ? customerBills(data, sel.mobile) : [];
  return (
    <div>
      <h1>Customers</h1>
      <div className="card">
        <h2>Add customer</h2>
        <div className="row"><div><label>Name</label><input value={name} onChange={(e) => setName(e.target.value)} /></div><div><label>Mobile</label><input value={mobile} onChange={(e) => setMobile(e.target.value)} /></div><button className="btn" onClick={addCustomer}>Add Customer</button></div>
      </div>
      <div className="card">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customer by name or mobile…" />
        <table style={{ marginTop: 12 }}><thead><tr><th>Name</th><th>Mobile</th><th>Bills</th><th>Total spent</th><th></th></tr></thead>
        <tbody>{filtered.map((c) => {
          const bills = customerBills(data, c.mobile);
          const total = bills.reduce((s, b) => s + b.total, 0);
          return <tr key={c.id}><td><b>{c.name}</b> {bills.length >= 2 && <span className="badge">Repeat customer</span>}</td><td>{c.mobile}</td><td>{bills.length}</td><td>{inr(total)}</td><td><button className="btn small secondary" onClick={() => setSelected(c.id)}>History</button></td></tr>;
        })}</tbody></table>
      </div>
      {sel && (
        <div className="card">
          <h2>{sel.name} — purchase history ({sel.mobile})</h2>
          <p>Bills: {billCountForCustomer(data, sel.mobile)} · Total: {inr(history.reduce((s, b) => s + b.total, 0))}</p>
          {history.length === 0 ? <p className="muted">No previous bills.</p> : <table><thead><tr><th>Bill No</th><th>Date</th><th>Items</th><th>Total</th><th>Payment</th></tr></thead><tbody>{history.map((b) => <tr key={b.id}><td>{b.billNo}</td><td>{new Date(b.date).toLocaleDateString('en-IN')}</td><td>{b.items.map((i) => `${i.name} (${i.size}) x${i.qty}`).join(', ')}</td><td>{inr(b.total)}</td><td>{b.paymentMethod}</td></tr>)}</tbody></table>}
          <button className="btn secondary" onClick={() => setSelected(null)}>Close</button>
        </div>
      )}
    </div>
  );
}
