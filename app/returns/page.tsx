'use client';
import { useEffect, useState } from 'react';
import { loadStoreAsync, commitStoreWithStock } from '../../lib/store';
import type { Bill, StoreData } from '../../lib/types';
import { uid } from '../../lib/serial';
import { inr } from '../../lib/billing';

export default function ReturnsPage() {
  const [data, setData] = useState<StoreData | null>(null);
  const [q, setQ] = useState('');
  const [bill, setBill] = useState<Bill | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { loadStoreAsync().then(setData); }, []);
  if (!data) return <p>Loading…</p>;

  function searchBill() {
    const b = data!.bills.find((x) => x.billNo.toLowerCase() === q.trim().toLowerCase() || x.customerMobile.includes(q.trim()));
    if (!b) { setMsg(`No bill found for ${q}`); setBill(null); return; }
    setBill(b); setMsg('');
  }

  async function doReturn(itemIdx: number, kind: 'return' | 'exchange') {
    if (!bill) return;
    const item = bill.items[itemIdx];
    const qty = 1;
    // Save against a FRESH copy from Supabase, not this page's snapshot:
    // the page may have been loaded before a bill was deleted (on this
    // phone or the other one), and saving its stale snapshot whole used
    // to upsert the deleted bill back into Supabase.
    const fresh = await loadStoreAsync();
    const next: StoreData = { ...fresh, returns: [{ id: uid('r'), billId: bill.id, billNo: bill.billNo, variantId: item.variantId, productName: item.name, size: item.size, qty, amount: item.lineTotal, date: new Date().toISOString(), kind }, ...fresh.returns] };
    setData(await commitStoreWithStock(next, [{ variantId: item.variantId, delta: qty }]));
    setMsg(kind === 'return' ? `Returned 1 x ${item.name} (${item.size}). Stock restored. Amount ${inr(item.lineTotal)} recorded as return.` : `Exchanged 1 x ${item.name} (${item.size}). Stock restored. Now make a separate New Bill for the replacement product — stock will update for that bill too.`);
  }

  return (
    <div>
      <h1>Returns &amp; Exchanges</h1>
      <div className="card">
        <p className="muted">Search the original bill, select the returned product, and stock is restored automatically.</p>
        <div className="row"><input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') searchBill(); }} placeholder="Bill No e.g. KW-1001 or customer mobile…" /><button className="btn" onClick={searchBill}>Search Bill</button></div>
        {msg && <p className="muted">{msg}</p>}
        {bill && (
          <div style={{ marginTop: 12 }}>
            <h3>Bill {bill.billNo} — {bill.customerName || 'Walk-in'} · {inr(bill.total)} ({bill.paymentMethod})</h3>
            <table><thead><tr><th>Product</th><th>Size</th><th>Qty</th><th>Total</th><th></th></tr></thead>
            <tbody>{bill.items.map((it, i) => <tr key={i}><td>{it.name} ({it.designNumber})</td><td>{it.size}</td><td>{it.qty}</td><td>{inr(it.lineTotal)}</td><td><button className="btn small" onClick={() => doReturn(i, 'return')}>Return</button>{' '}<button className="btn small secondary" onClick={() => doReturn(i, 'exchange')}>Exchange</button></td></tr>)}</tbody></table>
            <p className="muted">Exchange: return the original here, then add the replacement through a separate New Bill. Keep the New Bill simple — no return/exchange wording there.</p>
          </div>
        )}
      </div>
      <div className="card">
        <h2>Return records</h2>
        {data.returns.length === 0 ? <p className="muted">No returns yet.</p> : <table><thead><tr><th>Bill No</th><th>Product</th><th>Size</th><th>Qty</th><th>Amount</th><th>Type</th><th>Date</th></tr></thead><tbody>{data.returns.map((r) => <tr key={r.id}><td>{r.billNo}</td><td>{r.productName}</td><td>{r.size}</td><td>{r.qty}</td><td>{inr(r.amount)}</td><td>{r.kind}</td><td>{new Date(r.date).toLocaleString('en-IN')}</td></tr>)}</tbody></table>}
      </div>
    </div>
  );
}
