'use client';
import { useEffect, useState } from 'react';
import { loadStoreAsync, saveStoreAsync, deleteProduct } from '../../lib/store';
import { SIZE_ORDER, generateSerialNumber } from '../../lib/serial';
import { uid } from '../../lib/serial';
import type { Category, Product, StoreData, Variant } from '../../lib/types';
import { inr } from '../../lib/billing';

export default function ProductsPage() {
  const [data, setData] = useState<StoreData | null>(null);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<'All' | Category>('All');
  const [name, setName] = useState(''); const [category, setCategory] = useState<Category>('Kidswear');
  const [colour, setColour] = useState(''); const [purchase, setPurchase] = useState(''); const [selling, setSelling] = useState('');
  const [sizes, setSizes] = useState<string[]>(['S', 'M', 'L']);
  const [customSize, setCustomSize] = useState('');
  const [qtyMap, setQtyMap] = useState<Record<string, string>>({ S: '5', M: '5', L: '5' });
  const [detail, setDetail] = useState<Product | null>(null);
  const [editId, setEditId] = useState<string | null>(null);

  useEffect(() => { loadStoreAsync().then(setData); }, []);
  if (!data) return <p>Loading…</p>;

  // Save a change against a FRESH copy from Supabase, not this page's
  // snapshot: the page may have been loaded before a bill was deleted
  // (on this phone or the other one), and saving its stale snapshot
  // whole used to upsert the deleted bill back into Supabase.
  async function applyChange(fn: (fresh: StoreData) => StoreData) {
    const fresh = await loadStoreAsync();
    const next = fn(fresh);
    await saveStoreAsync(next);
    setData({ ...next });
  }

  // Option A: design number is NEVER typed by the user. It is generated here.
  async function addProduct() {
    if (!name.trim()) { alert('Enter product name'); return; }
    const fresh = await loadStoreAsync();
    const designNumber = String(fresh.nextDesignNumber).padStart(8, '0');
    const id = uid('p');
    const product: Product = { id, name: name.trim(), designNumber, category, colour: colour.trim() || '-', purchasePrice: Number(purchase) || 0, sellingPrice: Number(selling) || 0, createdAt: new Date().toISOString() };
    const variants: Variant[] = sizes.map((size) => ({ id: uid('v'), productId: id, size, barcode: generateSerialNumber(designNumber, size), quantity: Number(qtyMap[size]) || 0 }));
    const next: StoreData = { ...fresh, products: [...fresh.products, product], variants: [...fresh.variants, ...variants], nextDesignNumber: fresh.nextDesignNumber + 1 };
    await saveStoreAsync(next);
    setData({ ...next });
    alert(`Product added. Design number auto-generated: ${designNumber}. QR serial numbers: ${variants.map((v) => `${v.size}=${v.barcode}`).join(', ')}`);
    setName(''); setColour(''); setPurchase(''); setSelling(''); setSizes(['S', 'M', 'L']); setQtyMap({ S: '5', M: '5', L: '5' });
  }

  async function onDeleteProduct(id: string) {
    if (!confirm('Delete this product and all its sizes?')) return;
    try {
      // Deletes only the product/variants directly in Supabase and
      // re-loads — it never re-saves bills, so a deleted bill cannot
      // come back when a product is deleted.
      setData(await deleteProduct(data!, id));
    } catch (e) {
      console.error('Delete product failed:', e);
      alert(e instanceof Error ? e.message : 'Could not delete the product — please try again.');
    }
  }

  function saveEdit(p: Product) {
    void applyChange((fresh) => ({ ...fresh, products: fresh.products.map((x) => x.id === p.id ? p : x) }));
    setEditId(null);
  }

  const filtered = data.products.filter((p) => (cat === 'All' || p.category === cat) && (p.name.toLowerCase().includes(q.toLowerCase()) || p.designNumber.includes(q)));
  const toggleSize = (s: string) => setSizes(sizes.includes(s) ? sizes.filter((x) => x !== s) : [...sizes, s]);

  return (
    <div>
      <h1>Products</h1>
      <div className="card">
        <h2>Add new product — design number is auto-generated (Option A)</h2>
        <p className="muted">Next design number: <b>{String(data.nextDesignNumber).padStart(8, '0')}</b>. Select sizes, enter quantity per size, and QR codes are generated automatically.</p>
        <div className="row">
          <div><label>Product name</label><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kids Frock - Pink Floral" /></div>
          <div><label>Category</label><select value={category} onChange={(e) => setCategory(e.target.value as Category)}><option>Kidswear</option><option>Womenswear</option></select></div>
          <div><label>Colour</label><input value={colour} onChange={(e) => setColour(e.target.value)} placeholder="Pink" /></div>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <div><label>Purchase price (₹)</label><input value={purchase} onChange={(e) => setPurchase(e.target.value)} type="number" /></div>
          <div><label>Selling price (₹)</label><input value={selling} onChange={(e) => setSelling(e.target.value)} type="number" /></div>
        </div>
        <div style={{ marginTop: 10 }}><label>Sizes</label>
          <div className="row">{SIZE_ORDER.map((s) => <label key={s} style={{ flex: '0 0 auto' }}><input type="checkbox" checked={sizes.includes(s)} onChange={() => toggleSize(s)} style={{ width: 'auto' }} /> {s}</label>)}</div>
          <div className="row" style={{ marginTop: 8 }}><input value={customSize} onChange={(e) => setCustomSize(e.target.value)} placeholder="Custom size e.g. 6XL" /><button className="btn secondary" onClick={() => { if (customSize.trim() && !sizes.includes(customSize.trim().toUpperCase())) { setSizes([...sizes, customSize.trim().toUpperCase()]); setCustomSize(''); } }}>Add size</button></div>
        </div>
        <div style={{ marginTop: 10 }}><label>Quantity per size</label>
          <div className="row">{sizes.map((s) => <div key={s}><label>{s}</label><input value={qtyMap[s] || ''} onChange={(e) => setQtyMap({ ...qtyMap, [s]: e.target.value })} type="number" /></div>)}</div>
        </div>
        <button className="btn" style={{ marginTop: 12 }} onClick={addProduct}>Add Product &amp; Generate QR Codes</button>
      </div>

      <div className="card">
        <div className="row"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or design number…" /><select value={cat} onChange={(e) => setCat(e.target.value as 'All' | Category)}><option value="All">All categories</option><option>Kidswear</option><option>Womenswear</option></select></div>
        <table style={{ marginTop: 12 }}><thead><tr><th>Product</th><th>Design</th><th>Category</th><th>Colour</th><th>Purchase</th><th>Selling</th><th>Stock</th><th></th></tr></thead>
        <tbody>{filtered.map((p) => {
          const stock = data.variants.filter((v) => v.productId === p.id).reduce((s, v) => s + v.quantity, 0);
          const editing = editId === p.id;
          return <tr key={p.id}>
            <td>{editing ? <input defaultValue={p.name} onBlur={(e) => { p.name = e.target.value; }} /> : <b>{p.name}</b>}</td>
            <td>{p.designNumber}</td><td>{p.category}</td><td>{p.colour}</td>
            <td>{inr(p.purchasePrice)}</td>
            <td>{editing ? <input type="number" defaultValue={p.sellingPrice} onBlur={(e) => { p.sellingPrice = Number(e.target.value) || p.sellingPrice; }} /> : inr(p.sellingPrice)}</td>
            <td>{stock}</td>
            <td>
              <button className="btn small secondary" onClick={() => setDetail(p)}>View</button>{' '}
              {editing ? <button className="btn small" onClick={() => saveEdit(p)}>Save</button> : <button className="btn small secondary" onClick={() => setEditId(p.id)}>Edit</button>}{' '}
              <button className="btn small danger" onClick={() => onDeleteProduct(p.id)}>Delete</button>
            </td></tr>;
        })}</tbody></table>
        {filtered.length === 0 && <p className="muted">No products match.</p>}
      </div>

      {detail && (
        <div className="card">
          <h2>{detail.name} — details</h2>
          <p>Design: {detail.designNumber} · Category: {detail.category} · Colour: {detail.colour} · Purchase {inr(detail.purchasePrice)} · Selling {inr(detail.sellingPrice)}</p>
          <table><thead><tr><th>Size</th><th>Serial Number</th><th>Quantity</th></tr></thead>
          <tbody>{data.variants.filter((v) => v.productId === detail.id).map((v) => <tr key={v.id}><td>{v.size}</td><td>{v.barcode}</td><td>{v.quantity}</td></tr>)}</tbody></table>
          <button className="btn secondary" onClick={() => setDetail(null)}>Close</button>
        </div>
      )}
    </div>
  );
}
