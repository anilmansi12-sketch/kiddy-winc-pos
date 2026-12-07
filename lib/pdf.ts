import { jsPDF } from 'jspdf';
import type { Bill } from './types';
import { inr } from './billing';

// Bill PDF in the browser (jsPDF). No server needed.
export function makeBillPdf(bill: Bill): jsPDF {
  const doc = new jsPDF();
  let y = 16;
  doc.setFontSize(18);
  doc.text('KIDDY WINC', 105, y, { align: 'center' });
  y += 7;
  doc.setFontSize(10);
  doc.text('Kidswear & Ladieswear  |  Retail Billing', 105, y, { align: 'center' });
  y += 10;
  doc.setFontSize(12);
  doc.text(`Bill No: ${bill.billNo}`, 14, y);
  doc.text(`Date: ${new Date(bill.date).toLocaleString('en-IN')}`, 140, y, { align: 'left' });
  y += 8;
  doc.text(`Customer: ${bill.customerName || 'Walk-in Customer'}`, 14, y);
  y += 6;
  if (bill.customerMobile) doc.text(`Mobile: ${bill.customerMobile}`, 14, y);
  y += 8;
  doc.text(`Payment: ${bill.paymentMethod}`, 14, y);
  y += 10;
  doc.setFontSize(11);
  doc.text('Item', 14, y); doc.text('Size', 90, y); doc.text('Qty', 120, y); doc.text('Price', 145, y); doc.text('Total', 175, y);
  y += 6;
  doc.line(14, y, 196, y); y += 6;
  for (const it of bill.items) {
    doc.text(`${it.name} (${it.designNumber})`, 14, y);
    doc.text(it.size, 90, y);
    doc.text(String(it.qty), 120, y);
    doc.text(inr(it.billedPrice), 145, y);
    doc.text(inr(it.lineTotal), 175, y);
    y += 7;
    if (y > 260) { doc.addPage(); y = 16; }
  }
  y += 4;
  doc.line(14, y, 196, y); y += 8;
  doc.text(`Subtotal: ${inr(bill.subtotal)}`, 14, y); y += 7;
  doc.text(`Discount: -${inr(bill.totalDiscount)}`, 14, y); y += 7;
  doc.setFontSize(13);
  doc.text(`Total: ${inr(bill.total)}`, 14, y); y += 10;
  doc.setFontSize(10);
  doc.text('Thank you for shopping at KIDDY WINC!', 105, y, { align: 'center' });
  return doc;
}

export function downloadBillPdf(bill: Bill): void {
  const doc = makeBillPdf(bill);
  doc.save(`KIDDY-WINC-${bill.billNo}.pdf`);
}

// ---- OPTIONAL Supabase Storage hook (clearly marked) ----
// To use Supabase instead of a browser download, set in .env.local:
//   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
//   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
// Then call uploadBillPdfToSupabase() after makeBillPdf(). If the env vars
// are not set, this returns null and the app falls back to downloadBillPdf().
// No Supabase credentials are included in this project.
export async function uploadBillPdfToSupabase(bill: Bill): Promise<string | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  try {
    const doc = makeBillPdf(bill);
    const blob = doc.output('blob');
    const path = `bills/${bill.billNo}.pdf`;
    const res = await fetch(`${url}/storage/v1/object/bills/${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/pdf', apikey: key },
      body: blob,
    });
    if (!res.ok) return null;
    return `${url}/storage/v1/object/public/bills/${path}`;
  } catch { return null; }
}

export function whatsappBillLink(bill: Bill): string {
  const mobile = (bill.customerMobile || '').replace(/\D/g, '');
  const lines = [
    `KIDDY WINC - Bill ${bill.billNo}`,
    `Date: ${new Date(bill.date).toLocaleDateString('en-IN')}`,
    ...bill.items.map((i) => `${i.name} (${i.size}) x${i.qty} - ${inr(i.lineTotal)}`),
    `Total: ${inr(bill.total)} (${bill.paymentMethod})`,
    'Thank you for shopping at KIDDY WINC!',
  ];
  const text = encodeURIComponent(lines.join('\n'));
  // If no mobile, wa.me without a number still opens WhatsApp to choose a contact.
  return mobile ? `https://wa.me/91${mobile}?text=${text}` : `https://wa.me/?text=${text}`;
}
