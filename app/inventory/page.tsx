'use client';
import { useEffect, useState } from 'react';
import { loadStoreAsync } from '../../lib/store';
import { designNumberFromSerialNumber } from '../../lib/serial';
import type { StoreData } from '../../lib/types';
import { inr } from '../../lib/billing';
import QrScanner from '../../components/QrScanner';

export default function InventoryPage() {
  const [data, setData] = useState<StoreData | null>(null);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [lookup, setLookup] = useState('');
  const [scanning, setScanning] = useState(false);
  useEffect(() => { loadStoreAsync().then(setData); }, []);
  if (!data) return <p>Loading…</p>;

  const filtered = data.products.filter((p) => (cat === 'All' || p.category === cat) && (p.name.toLowerCase().includes(q.toLowerCase()) || p.designNumber.includes(q) || data.variants.some((v) => v.productId === p.id && v.barcode.includes(q))));

  // Design-wise size availability: scan/enter ANY serial number of a design.
  const design = lookup.trim() ? designNumberFromSerialNumber(lookup.trim()) : '';
  const designProduct = design ? data.products.find((p) => p.designNumber === design) : undefined;
  const designVariants = designProduct ? data.variants.filter((v) => v.productId === designProduct.id) : [];

  return (
    <div>
      <h1>Inventory</h1>
      <div className="card">
        <h2>Design-wise size availability</h2>
        <p className="muted">Scan or enter any serial number of a design — the POS finds its common design number and shows all sizes. Use the camera, a USB / Bluetooth QR scanner (scan into the field), or type it.</p>
        <div className="row"><input value={lookup} onChange={(e) => setLookup(e.target.value)} placeholder="Scan or type serial number, e.g. 8901000102" /><button className="btn scan-btn" onClick={() => setScanning(true)} type="button">📷 Scan QR</button><button className="btn secondary" onClick={() => setLookup('')}>Clear</button></div>
        {scanning && <QrScanner onScan={(code) => { setScanning(false); setLookup(code); }} onClose={() => setScanning(false)} />}
        {design && !designProduct && <p className="muted">No design found for {design}.</p>}
        {designProduct && (
          <div style={{ marginTop: 12 }}>
            <h3>{designProduct.name} — Design {designProduct.designNumber}</h3>
            <table><thead><tr><th>Size</th><th>Serial Number</th><th>Quantity</th><th>Status</th></tr></thead>
            <tbody>{designVariants.map((v) => <tr key={v.id}><td>{v.size}</td><td>{v.barcode}</td><td>{v.quantity}</td><td>{v.quantity > 0 ? <span className="badge">In stock</span> : <span className="badge red">Out of stock</span>}</td></tr>)}</tbody></table>
          </div>
        )}
      </div>
      <div className="card">
        <div className="row"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, design number or serial number…" /><select value={cat} onChange={(e) => setCat(e.target.value)}><option>All</option><option>Kidswear</option><option>Womenswear</option></select></div>
        <table style={{ marginTop: 12 }}><thead><tr><th>Product</th><th>Design</th><th>Category</th><th>Colour</th><th>Sizes &amp; stock</th><th>Total stock</th></tr></thead>
        <tbody>{filtered.map((p) => {
          const vs = data.variants.filter((v) => v.productId === p.id);
          return <tr key={p.id}><td><b>{p.name}</b><br /><span className="muted">Selling {inr(p.sellingPrice)}</span></td><td>{p.designNumber}</td><td>{p.category}</td><td>{p.colour}</td><td>{vs.map((v) => `${v.size}: ${v.quantity}`).join(' · ')}</td><td>{vs.reduce((s, v) => s + v.quantity, 0)}</td></tr>;
        })}</tbody></table>
      </div>
      <p className="muted">Stock updates automatically after billing, and is restored automatically after a return.</p>
    </div>
  );
}
