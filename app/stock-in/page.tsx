'use client';
import { useEffect, useState } from 'react';
import { loadStoreAsync, commitStoreWithStock } from '../../lib/store';
import { variantBySerialNumber } from '../../lib/store';
import type { StoreData } from '../../lib/types';
import { uid } from '../../lib/serial';
import QrScanner from '../../components/QrScanner';

export default function StockInPage() {
  const [data, setData] = useState<StoreData | null>(null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{ variantId: string; productName: string; designNumber: string; size: string; qty: number } | null>(null);
  const [qty, setQty] = useState('');
  const [msg, setMsg] = useState('');
  const [scanning, setScanning] = useState(false);
  useEffect(() => { loadStoreAsync().then(setData); }, []);
  if (!data) return <p>Loading…</p>;

  function search(raw?: string) {
    const term = (raw ?? q).trim();
    const v = variantBySerialNumber(data!, term);
    if (!v) { setMsg(`No product found for ${term}`); setFound(null); return; }
    const p = data!.products.find((x) => x.id === v.productId);
    setFound({ variantId: v.id, productName: p?.name || '', designNumber: p?.designNumber || '', size: v.size, qty: v.quantity });
    setMsg('');
  }

  async function addStock() {
    if (!found) return;
    const n = Number(qty);
    if (!n || n <= 0) { setMsg('Enter a quantity received'); return; }
    // Save against a FRESH copy from Supabase, not this page's snapshot:
    // the page may have been loaded before a bill was deleted (on this
    // phone or the other one), and saving its stale snapshot whole used
    // to upsert the deleted bill back into Supabase.
    const fresh = await loadStoreAsync();
    const next: StoreData = { ...fresh, stockIns: [{ id: uid('s'), variantId: found.variantId, productName: found.productName, designNumber: found.designNumber, size: found.size, qty: n, date: new Date().toISOString() }, ...fresh.stockIns] };
    setData(await commitStoreWithStock(next, [{ variantId: found.variantId, delta: n }]));
    setMsg(`Added ${n} to ${found.productName} (${found.size}). New stock: ${found.qty + n}. Other sizes unchanged.`);
    setFound({ ...found, qty: found.qty + n }); setQty('');
  }

  return (
    <div>
      <h1>Stock In</h1>
      <div className="card">
        <p className="muted">Search by serial number or design number, select the size (the serial number already tells the size), enter quantity received. Only that size is updated. Use the camera, a USB / Bluetooth QR scanner (scan into the field), or type it.</p>
        <div className="row"><input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') search(); }} placeholder="Scan or type serial number, e.g. 8901000102" /><button className="btn scan-btn" onClick={() => setScanning(true)} type="button">📷 Scan QR</button><button className="btn" onClick={() => search()}>Search</button></div>
        {scanning && <QrScanner onScan={(code) => { setScanning(false); setQ(code); search(code); }} onClose={() => setScanning(false)} />}
        {msg && <p className="muted">{msg}</p>}
        {found && (
          <div style={{ marginTop: 12 }}>
            <p><b>{found.productName}</b> — Design {found.designNumber} · Size {found.size} · Current stock {found.qty}</p>
            <div className="row"><div><label>Quantity received</label><input value={qty} onChange={(e) => setQty(e.target.value)} type="number" placeholder="e.g. 5" /></div></div>
            <button className="btn" style={{ marginTop: 10 }} onClick={addStock}>Add Stock</button>
            <p className="muted">Example: receiving 5 more of size M adds 5 to M only.</p>
          </div>
        )}
      </div>
      <div className="card">
        <h2>Recent Stock In</h2>
        {data.stockIns.length === 0 ? <p className="muted">No stock-in records yet.</p> : <table><thead><tr><th>Product</th><th>Design</th><th>Size</th><th>Qty</th><th>Date</th></tr></thead><tbody>{data.stockIns.slice(0, 20).map((s) => <tr key={s.id}><td>{s.productName}</td><td>{s.designNumber}</td><td>{s.size}</td><td>+{s.qty}</td><td>{new Date(s.date).toLocaleString('en-IN')}</td></tr>)}</tbody></table>}
      </div>
    </div>
  );
}
