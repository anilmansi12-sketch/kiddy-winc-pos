'use client';
import { useEffect, useRef, useState } from 'react';
import { loadStoreAsync, commitStoreWithStock } from '../../lib/store';
import { variantBySerialNumber, productById } from '../../lib/store';
import type { Bill, BillItem, PaymentMethod, StoreData } from '../../lib/types';
import { billTotals, inr, lineTotal } from '../../lib/billing';
import { uid } from '../../lib/serial';
import BillCart from '../../components/BillCart';
import QrScanner from '../../components/QrScanner';
import { downloadBillPdf, uploadBillPdfToSupabase, whatsappBillLink } from '../../lib/pdf';

export default function BillPage() {
  const [data, setData] = useState<StoreData | null>(null);
  const [code, setCode] = useState('');
  const [items, setItems] = useState<BillItem[]>([]);
  const [custName, setCustName] = useState('');
  const [custMobile, setCustMobile] = useState('');
  const [payment, setPayment] = useState<PaymentMethod>('Cash');
  const [msg, setMsg] = useState('');
  const [lastBill, setLastBill] = useState<Bill | null>(null);
  const [savedPdfUrl, setSavedPdfUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { loadStoreAsync().then(setData); inputRef.current?.focus(); }, []);
  if (!data) return <p>Loading…</p>;

  function addBySerial(raw: string) {
    const serial = raw.trim();
    if (!serial) return;
    const variant = variantBySerialNumber(data!, serial);
    if (!variant) { setMsg(`Serial number not found: ${serial}`); return; }
    if (variant.quantity <= 0) { setMsg(`Out of stock for ${serial}`); return; }
    const product = productById(data!, variant.productId);
    if (!product) { setMsg('Product not found for this serial number'); return; }
    const existing = items.findIndex((i) => i.variantId === variant.id);
    if (existing >= 0) {
      const next = [...items];
      next[existing] = { ...next[existing], qty: next[existing].qty + 1, lineTotal: lineTotal({ ...next[existing], qty: next[existing].qty + 1 }) };
      setItems(next);
    } else {
      const item: BillItem = { variantId: variant.id, productId: product.id, name: product.name, designNumber: product.designNumber, size: variant.size, colour: product.colour, category: product.category, qty: 1, originalPrice: product.sellingPrice, billedPrice: product.sellingPrice, discountType: 'none', discountValue: 0, lineTotal: product.sellingPrice };
      setItems([...items, item]);
    }
    setMsg(`Added: ${product.name} (${variant.size}) — ${inr(product.sellingPrice)}`);
    setCode('');
    // Keep focus in the serial number field so the next scan (hardware
    // QR scanner or typed serial number + Enter) works straight away.
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  function handleScan(code: string) {
    setScanning(false);
    addBySerial(code);
  }

  const totals = billTotals(items);

  async function completeBill() {
    if (items.length === 0) { setMsg('Cart is empty. Scan a QR code first.'); return; }
    // Stock check
    for (const it of items) {
      const v = data!.variants.find((x) => x.id === it.variantId);
      if (!v || v.quantity < it.qty) { setMsg(`Not enough stock for ${it.name} (${it.size})`); return; }
    }
    const billNo = `KW-${data!.nextBillNo}`;
    const bill: Bill = { id: uid('b'), billNo, date: new Date().toISOString(), customerName: custName.trim(), customerMobile: custMobile.trim(), items, subtotal: totals.subtotal, totalDiscount: totals.totalDiscount, total: totals.total, paymentMethod: payment, createdAt: new Date().toISOString() };
    // Save against a FRESH copy from Supabase, not this page's snapshot:
    // the page may have been loaded before a bill was deleted (on this
    // phone or the other one), and saving its stale snapshot whole used
    // to upsert the deleted bill back into Supabase. Use the fresh
    // nextBillNo too, so two phones cannot generate the same bill number.
    const fresh = await loadStoreAsync();
    const freshBillNo = `KW-${fresh.nextBillNo}`;
    const freshBill: Bill = { ...bill, billNo: freshBillNo };
    let customers = fresh.customers;
    if (custMobile.trim() && !customers.some((c) => c.mobile === custMobile.trim())) {
      customers = [...customers, { id: uid('c'), name: custName.trim() || 'Customer', mobile: custMobile.trim(), createdAt: new Date().toISOString() }];
    }
    const next: StoreData = { ...fresh, customers, bills: [freshBill, ...fresh.bills], nextBillNo: fresh.nextBillNo + 1 };
    setData(await commitStoreWithStock(next, items.map((it) => ({ variantId: it.variantId, delta: -it.qty }))));
    setLastBill(freshBill);
    setItems([]); setCustName(''); setCustMobile('');
    setMsg(`Bill ${freshBillNo} saved — ${inr(freshBill.total)} by ${payment}. Stock updated.`);
    // Optional Supabase upload; falls back to browser download if not configured.
    const url = await uploadBillPdfToSupabase(freshBill);
    setSavedPdfUrl(url);
  }

  return (
    <div>
      <h1>New Bill</h1>
      <div className="card">
        <label>Scan QR — camera, USB / Bluetooth QR scanner, or type the serial number</label>
        <div className="row">
          <input ref={inputRef} value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addBySerial(code); }} placeholder="Scan or type serial number, e.g. 8901000102, then Enter" autoFocus />
          <button className="btn scan-btn" onClick={() => setScanning(true)} type="button">📷 Scan QR</button>
          <button className="btn" onClick={() => addBySerial(code)}>Add to Bill</button>
        </div>
        {scanning && <QrScanner onScan={handleScan} onClose={() => { setScanning(false); setTimeout(() => inputRef.current?.focus(), 0); }} />}
        {msg && <p className="muted">{msg}</p>}
        <p className="muted">3 ways to add a product: (1) <b>Scan QR</b> — opens the device camera, point it at the QR code on the label and the product is added automatically. (2) <b>USB / Bluetooth QR scanner</b> — click in the serial number field, scan the QR code, the scanner types the serial number and presses Enter and the product is added. (3) <b>Type</b> the serial number and press Enter. Product is identified automatically, selling price is filled automatically. Edit price or discount from the More menu — the original selling price in inventory is never changed.</p>
      </div>

      <div className="card">
        <h2>Cart</h2>
        <BillCart items={items} onChange={setItems} />
        <div style={{ marginTop: 12 }}>
          <p>Subtotal: <b>{inr(totals.subtotal)}</b></p>
          <p>Total discount: <b>-{inr(totals.totalDiscount)}</b></p>
          <p style={{ fontSize: 20 }}>Final amount: <b>{inr(totals.total)}</b></p>
        </div>
      </div>

      <div className="card">
        <h2>Customer details (optional)</h2>
        <div className="row">
          <div><label>Customer name</label><input value={custName} onChange={(e) => setCustName(e.target.value)} placeholder="Walk-in customer — leave blank if not needed" /></div>
          <div><label>Mobile number</label><input value={custMobile} onChange={(e) => setCustMobile(e.target.value)} placeholder="10-digit mobile for WhatsApp bill" /></div>
        </div>
        <h2 style={{ marginTop: 16 }}>Payment method</h2>
        <div className="row">
          <label style={{ flex: '0 0 auto' }}><input type="radio" checked={payment === 'Cash'} onChange={() => setPayment('Cash')} style={{ width: 'auto' }} /> Cash</label>
          <label style={{ flex: '0 0 auto' }}><input type="radio" checked={payment === 'UPI'} onChange={() => setPayment('UPI')} style={{ width: 'auto' }} /> UPI</label>
        </div>
        <button className="btn" style={{ marginTop: 12 }} onClick={completeBill}>Complete Bill — {inr(totals.total)} by {payment}</button>
      </div>

      {lastBill && (
        <div className="card">
          <h2>Bill {lastBill.billNo} saved — {inr(lastBill.total)} ({lastBill.paymentMethod})</h2>
          <p>WhatsApp Bill Sharing: PDF is generated in the browser. If Supabase is configured, it is also uploaded there; otherwise download it below.</p>
          {savedPdfUrl && <p>Saved to Supabase: <a href={savedPdfUrl} target="_blank" rel="noreferrer">{savedPdfUrl}</a></p>}
          <div className="row">
            <button className="btn" onClick={() => downloadBillPdf(lastBill)}>Save Bill PDF</button>
            <a className="btn secondary" href={whatsappBillLink(lastBill)} target="_blank" rel="noreferrer" style={{ padding: '9px 14px', borderRadius: 8, background: '#25D366', color: '#fff' }}>Share on WhatsApp</a>
          </div>
          <p className="muted">WhatsApp opens wa.me with the bill text and the customer mobile. Attach the downloaded PDF in WhatsApp if needed.</p>
        </div>
      )}
    </div>
  );
}
