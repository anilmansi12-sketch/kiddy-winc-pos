export type Category = 'Kidswear' | 'Womenswear';
export type PaymentMethod = 'Cash' | 'UPI';

export interface Product {
  id: string;
  name: string;
  designNumber: string; // 8-digit, auto-generated, common across sizes
  category: Category;
  colour: string;
  purchasePrice: number;
  sellingPrice: number;
  createdAt: string;
}

export interface Variant {
  id: string;
  productId: string;
  size: string;
  barcode: string; // SERIAL NUMBER: designNumber + 2-digit size suffix, unique.
  // Stored field name kept as `barcode` for compatibility with existing
  // data — it holds the serial number, and the QR code encodes it.
  quantity: number;
}

export interface Customer {
  id: string;
  name: string;
  mobile: string;
  createdAt: string;
}

export type DiscountType = 'none' | 'percent' | 'fixed';

export interface BillItem {
  variantId: string;
  productId: string;
  name: string;
  designNumber: string;
  size: string;
  colour: string;
  category: Category;
  qty: number;
  originalPrice: number; // product selling price in inventory (never changed by bill)
  billedPrice: number; // actual price charged on this bill (editable)
  discountType: DiscountType;
  discountValue: number; // % or Rs
  lineTotal: number;
}

export interface Bill {
  id: string;
  billNo: string;
  date: string; // ISO
  customerName: string;
  customerMobile: string;
  items: BillItem[];
  subtotal: number;
  totalDiscount: number;
  total: number;
  paymentMethod: PaymentMethod;
  createdAt: string;
}

export interface ReturnRecord {
  id: string;
  billId: string;
  billNo: string;
  variantId: string;
  productName: string;
  size: string;
  qty: number;
  amount: number;
  date: string;
  kind: 'return' | 'exchange';
}

export interface StockInRecord {
  id: string;
  variantId: string;
  productName: string;
  designNumber: string;
  size: string;
  qty: number;
  date: string;
}

export interface StoreData {
  products: Product[];
  variants: Variant[];
  customers: Customer[];
  bills: Bill[];
  returns: ReturnRecord[];
  stockIns: StockInRecord[];
  nextDesignNumber: number; // e.g. 89010001
  nextBillNo: number;
}
