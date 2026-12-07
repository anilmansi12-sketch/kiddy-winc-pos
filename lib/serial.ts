// Option A — Automatic QR / serial-number generation.
// Serial number: design number (unique 8-digit number, starting at
// 89010001, incremented for every new design) + 2-digit size suffix.
// The serial number is COMMON across sizes only in its design part;
// the full 10-digit serial is unique per size. The QR code encodes
// exactly this serial-number string, e.g. design 89012345, size S
// -> serial "8901234501", and the QR code for S encodes "8901234501".
// This format is UNCHANGED from the old barcode system — only the
// printed code changed (QR instead of CODE128 barcode). Existing
// serial numbers such as 8901000102 still work everywhere.
export const SIZE_ORDER = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL', '4XL', '5XL', '6XL', '7XL'];

export const SIZE_SUFFIX: Record<string, string> = {
  S: '01', M: '02', L: '03', XL: '04', XXL: '05', XXXL: '06',
  '4XL': '07', '5XL': '08', '6XL': '09', '7XL': '10',
};

export function sizeSuffix(size: string): string {
  const s = size.trim().toUpperCase();
  if (SIZE_SUFFIX[s]) return SIZE_SUFFIX[s];
  const idx = SIZE_ORDER.indexOf(s);
  if (idx >= 0) return String(idx + 1).padStart(2, '0');
  return '11';
}

export function generateDesignNumber(next: number): string {
  return String(next).padStart(8, '0');
}

export function generateSerialNumber(designNumber: string, size: string): string {
  return `${designNumber}${sizeSuffix(size)}`;
}

// Backwards-compatible aliases — the stored field is still called
// `barcode` in localStorage data, and it holds the serial number.
export const generateBarcode = generateSerialNumber;
export const generateQrCodeData = generateSerialNumber;

export function designNumberFromSerialNumber(serial: string): string {
  const b = serial.trim();
  // Serial is design (8 digits) + suffix (2 digits). Anything longer:
  // take the first 8 digits as the design number.
  return b.length >= 8 ? b.slice(0, 8) : b;
}

export const designNumberFromBarcode = designNumberFromSerialNumber;

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}
