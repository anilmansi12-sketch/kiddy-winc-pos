'use client';
import { useEffect, useState } from 'react';
import { loadStoreAsync } from '../../lib/store';
import type { StoreData, Variant } from '../../lib/types';
import Label50x25, { downloadLabelPng } from '../../components/Label50x25';

export default function QrPage() {
  const [data, setData] = useState<StoreData | null>(null);
  const [selected, setSelected] = useState<string>('');
  const [q, setQ] = useState('');
  useEffect(() => { loadStoreAsync().then(setData); }, []);
  if (!data) return <p>Loading…</p>;
  const filtered = data.products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()) || p.designNumber.includes(q));
  const product = data.products.find((p) => p.id === selected) || filtered[0];
  const variants: Variant[] = product ? data.variants.filter((v) => v.productId === product.id) : [];

  function printLabels() { window.print(); }

  return (
    <div>
      <h1>QR Generator</h1>
      <p className="muted">Option A: design numbers and size QR codes are auto-generated when a product is added. Design is common across sizes; the last 2 digits identify the size. Each QR code encodes the serial number (design + 2-digit suffix). Label: 50 × 25 mm, no price.</p>
      <div className="card">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search product or design number…" />
        <select value={product?.id || ''} onChange={(e) => setSelected(e.target.value)} style={{ marginTop: 10 }}>
          {filtered.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.designNumber} ({p.category})</option>)}
        </select>
      </div>
      {product && (
        <div className="card">
          <h2>{product.name} — Design {product.designNumber}</h2>
          <p className="muted">{product.category} · {product.colour} · Selling price {product.sellingPrice} (not printed on label)</p>
          <div className="row">
            {variants.map((v) => (
              <div key={v.id} style={{ textAlign: 'center' }}>
                <Label50x25 name={product.name} designNumber={product.designNumber} size={v.size} colour={product.colour} serial={v.barcode} />
                <p style={{ fontSize: 13 }}>Size {v.size} · Qty {v.quantity}<br />Serial: {v.barcode}</p>
                <button className="btn small secondary" onClick={() => downloadLabelPng(v.barcode, { name: product.name, designNumber: product.designNumber, size: v.size, colour: product.colour })}>Download PNG</button>
              </div>
            ))}
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn" onClick={printLabels}>Print Labels</button>
            <button className="btn secondary" onClick={() => variants.forEach((v) => downloadLabelPng(v.barcode, { name: product.name, designNumber: product.designNumber, size: v.size, colour: product.colour }))}>Download All as PNG</button>
          </div>
          <p className="muted">Preview above is the 50 × 25 mm label. Print from your browser — set paper to 50 × 25 mm in the print dialog for exact size. Scan the QR with New Bill → Scan QR, or type the serial number below it.</p>
        </div>
      )}
      <div className="card">
        <h2>Size suffix map (Option A)</h2>
        <p>S=01 · M=02 · L=03 · XL=04 · XXL=05 · XXXL=06 · 4XL=07 · 5XL=08 · 6XL=09 · 7XL=10. Custom sizes get the next suffix. Example: design 89012345 → S 8901234501, M 8901234502, L 8901234503 — each QR code encodes that serial number.</p>
      </div>
    </div>
  );
}
