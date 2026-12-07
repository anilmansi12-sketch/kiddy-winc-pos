'use client';
import { useEffect, useState } from 'react';

// 50 x 25 mm label at 96 dpi = 189 x 94 px. No price on the label.
// The QR code encodes the serial number (design number + 2-digit
// size suffix, e.g. "8901234501") — the same serial format as before,
// only the printed code changed from a CODE128 barcode to a QR code.
export default function Label50x25({ name, designNumber, size, colour, serial }: { name: string; designNumber: string; size: string; colour: string; serial: string }) {
  const [qrUrl, setQrUrl] = useState('');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const QRCode = (await import('qrcode')).default;
        const url = await QRCode.toDataURL(serial, { width: 200, margin: 0, errorCorrectionLevel: 'M' });
        if (!cancelled) setQrUrl(url);
      } catch { /* QR library not loaded yet */ }
    })();
    return () => { cancelled = true; };
  }, [serial]);
  return (
    <div className="label50" id={`label-${serial}`}>
      <div className="label50-qr">
        {qrUrl ? <img src={qrUrl} alt={`QR code ${serial}`} /> : <span className="label50-qr-loading">QR…</span>}
      </div>
      <div className="label50-text">
        <b>KIDDY WINC</b>
        <span>{name}</span>
        <span>Design: {designNumber} | Size: {size} | {colour}</span>
        <span style={{ fontSize: 10, letterSpacing: 1 }}>{serial}</span>
      </div>
    </div>
  );
}

export interface LabelMeta { name: string; designNumber: string; size: string; colour: string; }

export async function downloadLabelPng(serial: string, meta?: LabelMeta): Promise<void> {
  const QRCode = (await import('qrcode')).default;
  const qrUrl = await QRCode.toDataURL(serial, { width: 300, margin: 0, errorCorrectionLevel: 'M' });
  const img = new Image();
  await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = reject; img.src = qrUrl; });
  const canvas = document.createElement('canvas');
  canvas.width = 567; canvas.height = 283; // 50x25mm at 288dpi for print quality
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000'; ctx.textAlign = 'left';
  // QR on the left, details on the right.
  ctx.drawImage(img, 16, 48, 190, 190);
  ctx.font = 'bold 30px Arial'; ctx.fillText('KIDDY WINC', 224, 84);
  if (meta) {
    ctx.font = '24px Arial';
    ctx.fillText(meta.name.slice(0, 22), 224, 122);
    ctx.font = '20px Arial';
    ctx.fillText(`Design: ${meta.designNumber}`, 224, 154);
    ctx.fillText(`Size: ${meta.size}  |  ${meta.colour}`, 224, 182);
  }
  ctx.font = 'bold 26px Arial'; ctx.textAlign = 'center';
  ctx.fillText(serial, 283, 268);
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `label-${serial}.png`;
  a.click();
}
