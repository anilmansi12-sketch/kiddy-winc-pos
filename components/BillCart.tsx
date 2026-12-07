'use client';
import { useState } from 'react';
import type { BillItem } from '../lib/types';
import { discountAmount, discountLabel, inr } from '../lib/billing';

export default function BillCart({ items, onChange }: { items: BillItem[]; onChange: (next: BillItem[]) => void }) {
  const [openMore, setOpenMore] = useState<number | null>(null);
  const [editPrice, setEditPrice] = useState<number | null>(null);
  const [priceVal, setPriceVal] = useState('');
  const [discType, setDiscType] = useState<'percent' | 'fixed'>('percent');
  const [discVal, setDiscVal] = useState('');

  function update(idx: number, patch: Partial<BillItem>) {
    const next = items.map((it, i) => {
      if (i !== idx) return it;
      const merged = { ...it, ...patch };
      const gross = merged.billedPrice * merged.qty;
      const disc = merged.discountType === 'percent' ? Math.round((gross * merged.discountValue) / 100) : merged.discountType === 'fixed' ? Math.min(gross, merged.discountValue) : 0;
      return { ...merged, lineTotal: Math.max(0, gross - disc) };
    });
    onChange(next);
  }

  if (items.length === 0) return <p className="muted">Cart is empty. Scan a QR code or enter a serial number above to add a product.</p>;
  return (
    <table>
      <thead><tr><th>Product</th><th>Size</th><th>Qty</th><th>Price</th><th>Discount</th><th>Total</th><th></th></tr></thead>
      <tbody>
        {items.map((it, idx) => (
          <tr key={idx}>
            <td><b>{it.name}</b><br /><span className="muted">{it.designNumber} · {it.colour} · {it.category}</span><br /><span className="muted">MRP {inr(it.originalPrice)}</span></td>
            <td>{it.size}</td>
            <td>{it.qty}</td>
            <td>
              {editPrice === idx ? (
                <span><input style={{ width: 90 }} value={priceVal} onChange={(e) => setPriceVal(e.target.value)} type="number" /> <button className="btn small" onClick={() => { update(idx, { billedPrice: Number(priceVal) || it.billedPrice }); setEditPrice(null); }}>Save</button></span>
              ) : (<span>{inr(it.billedPrice)} <button className="btn small secondary" onClick={() => { setEditPrice(idx); setPriceVal(String(it.billedPrice)); }}>Edit</button></span>)}
            </td>
            <td>{discountLabel(it.discountType, it.discountValue)}{it.discountType !== 'none' ? ` (-${inr(discountAmount(it))})` : ''}</td>
            <td><b>{inr(it.lineTotal)}</b></td>
            <td>
              <button className="btn small secondary" onClick={() => setOpenMore(openMore === idx ? null : idx)}>More</button>
              {openMore === idx && (
                <div className="card" style={{ marginTop: 6, minWidth: 220 }}>
                  <div className="row">
                    <div><label>Discount type</label><select value={discType} onChange={(e) => setDiscType(e.target.value as 'percent' | 'fixed')}><option value="percent">% Percent</option><option value="fixed">₹ Fixed</option></select></div>
                    <div><label>Value</label><input value={discVal} onChange={(e) => setDiscVal(e.target.value)} type="number" placeholder={discType === 'percent' ? '10' : '50'} /></div>
                  </div>
                  <div className="row" style={{ marginTop: 8 }}>
                    <button className="btn small" onClick={() => { update(idx, { discountType: discType, discountValue: Number(discVal) || 0 }); setOpenMore(null); }}>Apply discount</button>
                    <button className="btn small secondary" onClick={() => { update(idx, { discountType: 'none', discountValue: 0 }); setOpenMore(null); }}>Remove discount</button>
                  </div>
                  <div className="row" style={{ marginTop: 8 }}>
                    <button className="btn small secondary" onClick={() => { const q = prompt('New quantity', String(it.qty)); if (q) update(idx, { qty: Math.max(1, Number(q) || 1) }); }}>Edit quantity</button>
                    <button className="btn small danger" onClick={() => onChange(items.filter((_, i) => i !== idx))}>Remove product</button>
                  </div>
                  <p className="muted">Quick: <button className="btn small secondary" onClick={() => update(idx, { discountType: 'percent', discountValue: 5 })}>5%</button> <button className="btn small secondary" onClick={() => update(idx, { discountType: 'percent', discountValue: 10 })}>10%</button> <button className="btn small secondary" onClick={() => update(idx, { discountType: 'percent', discountValue: 15 })}>15%</button></p>
                </div>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
