import type { Bill, Customer, Product, ReturnRecord, StockInRecord, StoreData, Variant } from './types';
import { generateSerialNumber, generateDesignNumber, uid } from './serial';
import { getSupabase, isSupabaseConfigured, supabaseUrlProblem } from './supabase';

export const STORE_KEY = 'kiddy-winc-pos-v1';

// ---------------------------------------------------------------------------
// Local fallback (no Supabase configured): data lives in this browser only.
// Shared mode (Supabase env vars set): data lives in Supabase and is the
// same on every phone. Pages use loadStoreAsync()/saveStoreAsync().
// ---------------------------------------------------------------------------

function seed(): StoreData {
  const now = new Date().toISOString();
  const today = now;
  const products: Product[] = [
    { id: 'p1', name: 'Kids Frock - Pink Floral', designNumber: '89010001', category: 'Kidswear', colour: 'Pink', purchasePrice: 350, sellingPrice: 599, createdAt: now },
    { id: 'p2', name: 'Boys T-Shirt Set - Blue', designNumber: '89010002', category: 'Kidswear', colour: 'Blue', purchasePrice: 280, sellingPrice: 499, createdAt: now },
    { id: 'p3', name: 'Kids Denim Jeans', designNumber: '89010003', category: 'Kidswear', colour: 'Blue', purchasePrice: 400, sellingPrice: 699, createdAt: now },
    { id: 'p4', name: 'Womens Kurti - Floral', designNumber: '89010004', category: 'Womenswear', colour: 'Multicolour', purchasePrice: 550, sellingPrice: 999, createdAt: now },
    { id: 'p5', name: 'Womens Silk Saree - Red', designNumber: '89010005', category: 'Womenswear', colour: 'Red', purchasePrice: 1200, sellingPrice: 1999, createdAt: now },
    { id: 'p6', name: 'Womens Cotton Top', designNumber: '89010006', category: 'Womenswear', colour: 'White', purchasePrice: 300, sellingPrice: 549, createdAt: now },
  ];
  const spec: { productId: string; size: string; qty: number }[] = [
    { productId: 'p1', size: 'S', qty: 3 }, { productId: 'p1', size: 'M', qty: 5 }, { productId: 'p1', size: 'L', qty: 8 },
    { productId: 'p2', size: 'M', qty: 6 }, { productId: 'p2', size: 'L', qty: 4 }, { productId: 'p2', size: 'XL', qty: 2 },
    { productId: 'p3', size: 'S', qty: 4 }, { productId: 'p3', size: 'M', qty: 7 }, { productId: 'p3', size: 'L', qty: 5 }, { productId: 'p3', size: 'XL', qty: 3 },
    { productId: 'p4', size: 'S', qty: 2 }, { productId: 'p4', size: 'M', qty: 5 }, { productId: 'p4', size: 'L', qty: 8 }, { productId: 'p4', size: 'XL', qty: 0 }, { productId: 'p4', size: 'XXL', qty: 2 },
    { productId: 'p5', size: 'M', qty: 3 }, { productId: 'p5', size: 'L', qty: 4 }, { productId: 'p5', size: 'XL', qty: 2 },
    { productId: 'p6', size: 'S', qty: 6 }, { productId: 'p6', size: 'M', qty: 9 }, { productId: 'p6', size: 'L', qty: 7 }, { productId: 'p6', size: 'XL', qty: 4 },
  ];
  const variants: Variant[] = spec.map((s) => {
    const p = products.find((x) => x.id === s.productId)!;
    return { id: uid('v'), productId: s.productId, size: s.size, barcode: generateSerialNumber(p.designNumber, s.size), quantity: s.qty };
  });
  const customers: Customer[] = [
    { id: 'c1', name: 'Priya Sharma', mobile: '9876543210', createdAt: now },
    { id: 'c2', name: 'Anitha Rao', mobile: '9123456789', createdAt: now },
    { id: 'c3', name: 'Meera Nair', mobile: '9988776655', createdAt: now },
  ];
  // Two sample bills today so Reports shows data on first open.
  const bill1Items = [
    { variantId: variants[1].id, productId: 'p1', name: 'Kids Frock - Pink Floral', designNumber: '89010001', size: 'M', colour: 'Pink', category: 'Kidswear' as const, qty: 1, originalPrice: 599, billedPrice: 599, discountType: 'none' as const, discountValue: 0, lineTotal: 599 },
    { variantId: variants[4].id, productId: 'p2', name: 'Boys T-Shirt Set - Blue', designNumber: '89010002', size: 'L', colour: 'Blue', category: 'Kidswear' as const, qty: 1, originalPrice: 499, billedPrice: 499, discountType: 'percent' as const, discountValue: 10, lineTotal: 449 },
  ];
  const bills: Bill[] = [
    { id: 'b1', billNo: 'KW-1001', date: today, customerName: 'Priya Sharma', customerMobile: '9876543210', items: bill1Items, subtotal: 1098, totalDiscount: 50, total: 1048, paymentMethod: 'Cash', createdAt: today },
    { id: 'b2', billNo: 'KW-1002', date: today, customerName: 'Anitha Rao', customerMobile: '9123456789', items: [{ variantId: variants[13].id, productId: 'p4', name: 'Womens Kurti - Floral', designNumber: '89010004', size: 'L', colour: 'Multicolour', category: 'Womenswear' as const, qty: 1, originalPrice: 999, billedPrice: 999, discountType: 'none' as const, discountValue: 0, lineTotal: 999 }], subtotal: 999, totalDiscount: 0, total: 999, paymentMethod: 'UPI', createdAt: today },
  ];
  return { products, variants, customers, bills, returns: [] as ReturnRecord[], stockIns: [] as StockInRecord[], nextDesignNumber: 89010007, nextBillNo: 1003 };
}

// --- Local (sync) storage: fallback only, this browser only. -------------
export function loadStore(): StoreData {
  if (typeof window === 'undefined') return seed();
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) { const s = seed(); localStorage.setItem(STORE_KEY, JSON.stringify(s)); return s; }
    const parsed = JSON.parse(raw) as StoreData;
    if (!parsed.products || !parsed.variants) return seed();
    return parsed;
  } catch { return seed(); }
}

export function saveStore(data: StoreData): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORE_KEY, JSON.stringify(data));
}

export function resetStore(): StoreData {
  const s = seed();
  saveStore(s);
  return s;
}

// --- Shared storage (Supabase): same data on every phone. ----------------
export function isSharedMode(): boolean {
  return isSupabaseConfigured();
}

const num = (v: unknown, d = 0): number => (typeof v === 'number' ? v : Number(v ?? d) || d);

async function fetchAll<T>(table: string): Promise<T[]> {
  const sb = getSupabase();
  if (!sb) return [];
  // Small store: fetch in pages of 1000 so a large bill history is not cut off.
  const rows: T[] = [];
  let from = 0;
  for (;;) {
    const { data, error } = await sb.from(table).select('*').range(from, from + 999);
    if (error) throw error;
    rows.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) break;
    from += 1000;
  }
  return rows;
}

/** Last Supabase load error, if the last load fell back to local data.
 *  The Dashboard reads this so it can warn instead of claiming
 *  "Shared database" while actually showing local seed data — that
 *  is what hid the bad-URL problem until Delete surfaced it. */
let lastSupabaseLoadError: string | null = null;
export function getLastSupabaseError(): string | null {
  return lastSupabaseLoadError;
}

// ---------------------------------------------------------------------------
// Deleted-bill tombstones — why a deleted bill used to come back.
// ---------------------------------------------------------------------------
// Root cause (Dec 2026, phone / Vercel, shared Supabase mode): deleteBill()
// deleted the bill row directly in Supabase, but every other save goes
// through saveStoreAsync(), which upserts the WHOLE store from the page's
// in-memory snapshot. A page that was loaded BEFORE the bill was deleted
// still holds that bill in its snapshot — on the phone, Next.js reuses
// the cached Products page (useEffect runs only on mount), so after
// deleting a bill on the Dashboard and then deleting a product, the
// Products page's stale snapshot was saved whole and the bill (and its
// bill_items) were upserted straight back into Supabase. The same could
// happen from any stale page (add/edit product, add customer) and from
// the other phone. The bill was never "not deleted" — it was deleted,
// then re-created by the next whole-store save.
//
// Fix, in layers (so no single layer has to be perfect):
//  1. deleteBill() records the deleted bill in a `deleted_bills` table
//     in Supabase (and in localStorage on this phone) — a tombstone.
//  2. saveStoreAsync() strips tombstoned bills (and their items) from
//     any snapshot BEFORE upserting, and deletes their bill_items, so
//     a stale snapshot can never resurrect them. It also deletes any
//     tombstoned bill row still in Supabase via delNotIn('bills').
//  3. loadStoreAsync() hides tombstoned bills, so a bill that somehow
//     got re-created is not shown again.
//  4. deleteProduct() (new) deletes only the product/variants directly
//     in Supabase and never calls saveStoreAsync() — deleting a product
//     can no longer touch bills at all.
// A tombstone only applies to a bill created BEFORE the delete
// (bill.createdAt <= deletedAt), so if the database is ever wiped and
// re-seeded with the same sample bill ids, the fresh seed bills (created
// after the tombstone) are not wrongly hidden. If the `deleted_bills`
// table does not exist yet (the user has not re-run schema.sql), every
// tombstone call fails silently and layers 4 + the fresh reload in the
// Products/Customers pages still stop the reported bug.

export interface DeletedBill {
  id: string;
  billNo: string;
  deletedAt: string;
}

const DELETED_BILLS_KEY = 'kiddy-winc-deleted-bills-v1';

function localTombstones(): DeletedBill[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(DELETED_BILLS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DeletedBill[];
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

function saveLocalTombstone(t: DeletedBill): void {
  if (typeof window === 'undefined') return;
  try {
    const list = localTombstones().filter((x) => x.id !== t.id);
    list.push(t);
    localStorage.setItem(DELETED_BILLS_KEY, JSON.stringify(list));
  } catch { /* localStorage unavailable — shared tombstone still applies */ }
}

/** All known deleted bills: the shared table (if it exists) plus this
 *  phone's local list. Never throws — a missing table just means []. */
async function getDeletedBills(): Promise<DeletedBill[]> {
  const local = localTombstones();
  const sb = getSupabase();
  if (!sb) return local;
  try {
    const { data, error } = await sb.from('deleted_bills').select('id,bill_no,deleted_at');
    if (error) throw error;
    const shared: DeletedBill[] = (data ?? []).map((r) => ({
      id: String(r.id), billNo: String(r.bill_no ?? ''), deletedAt: String(r.deleted_at ?? ''),
    }));
    const byId = new Map<string, DeletedBill>();
    for (const t of [...local, ...shared]) byId.set(t.id, t);
    return [...byId.values()];
  } catch (e) {
    // Table does not exist yet (schema.sql not re-run) — fall back to
    // the local list; deleting a product still cannot resurrect a bill
    // because deleteProduct() never re-saves bills (layer 4).
    console.warn('deleted_bills lookup failed (table may not exist yet):', e);
    return local;
  }
}

/** Record a deleted bill as a tombstone, shared + local. Never throws. */
async function recordDeletedBill(billId: string, billNo: string): Promise<void> {
  const t: DeletedBill = { id: billId, billNo, deletedAt: new Date().toISOString() };
  saveLocalTombstone(t);
  const sb = getSupabase();
  if (!sb) return;
  try {
    const { error } = await sb.from('deleted_bills').upsert({
      id: billId, bill_no: billNo, deleted_at: t.deletedAt,
    });
    if (error) throw error;
  } catch (e) {
    console.warn('Could not record deleted bill in Supabase (deleted_bills table may not exist yet — re-run supabase/schema.sql):', e);
  }
}

function isTombstoned(bill: Bill, tombstones: DeletedBill[]): boolean {
  const t = tombstones.find((x) => x.id === bill.id);
  if (!t) return false;
  if (!t.deletedAt) return true;
  const created = Date.parse(bill.createdAt || bill.date || '');
  return Number.isNaN(created) || created <= Date.parse(t.deletedAt);
}

/** Remove tombstoned bills from a store snapshot (bills only — the
 *  products, customers, stock etc. in the snapshot are kept). */
function stripDeletedBills(data: StoreData, tombstones: DeletedBill[]): StoreData {
  if (!tombstones.length) return data;
  return { ...data, bills: data.bills.filter((b) => !isTombstoned(b, tombstones)) };
}

export async function loadStoreAsync(): Promise<StoreData> {
  const sb = getSupabase();
  if (!sb) return stripDeletedBills(loadStore(), localTombstones());
  lastSupabaseLoadError = null;
  try {
    const [products, variants, customers, bills, billItems, returns, stockIns, meta] = await Promise.all([
      fetchAll<Record<string, unknown>>('products'),
      fetchAll<Record<string, unknown>>('variants'),
      fetchAll<Record<string, unknown>>('customers'),
      fetchAll<Record<string, unknown>>('bills'),
      fetchAll<Record<string, unknown>>('bill_items'),
      fetchAll<Record<string, unknown>>('returns'),
      fetchAll<Record<string, unknown>>('stock_ins'),
      sb.from('meta').select('*').eq('id', 'store').maybeSingle(),
    ]);
    if (meta.error) throw meta.error;
    // Deleted-bill tombstones, fetched BEFORE any seeding decision:
    // if any bill was ever deleted, this database has been used and
    // must never be re-seeded (a re-seed would bring the deleted
    // bills back with fresh createdAt dates, bypassing the tombstone
    // check in isTombstoned()).
    const tombstones = await getDeletedBills();
    // First ever run in shared mode: seed the shared database ONCE.
    //
    // BUG (Dec 2026, phone / Vercel): the old check was just
    // `products.length === 0`. So deleting the LAST product made the
    // next load think the database had never been set up — and
    // loadStoreAsync() re-seeded everything: the 6 sample products,
    // the 3 sample customers AND the 2 sample bills (KW-1001,
    // KW-1002, ₹2,047). deleteProduct() in shared mode ends with
    // loadStoreAsync(), so the re-seed happened the instant the last
    // product was deleted — "when I delete the last product,
    // everything is coming back", including the bill.
    //
    // Seeding now requires ALL of these, i.e. a database that has
    // genuinely never been used:
    //   - every table empty (products, variants, customers, bills,
    //     bill_items, returns, stock_ins),
    //   - no deleted-bill tombstones, and
    //   - the meta counters still at the values schema.sql inserts
    //     (next_design_number 89010001, next_bill_no 1001) — the
    //     first seed writes them forward to 89010007 / 1003 and
    //     every later save keeps them there, so a used database
    //     never looks fresh again. (If the meta row is missing
    //     entirely, that is also treated as fresh — a database with
    //     no meta row and no data at all has never been seeded.)
    // Deleting all products / bills / customers now leaves the store
    // empty, with nothing coming back. No schema.sql re-run is
    // needed for this fix: it only reads the meta row that already
    // exists. A deliberate full wipe (delete every row including
    // meta, then re-run schema.sql) still re-seeds, as it should.
    const neverSeeded =
      products.length === 0 && variants.length === 0 &&
      customers.length === 0 && bills.length === 0 &&
      billItems.length === 0 && returns.length === 0 &&
      stockIns.length === 0 && tombstones.length === 0 &&
      (meta.data == null ||
        (num(meta.data?.next_design_number, 89010001) <= 89010001 &&
          num(meta.data?.next_bill_no, 1001) <= 1001));
    if (neverSeeded) {
      const s = seed();
      await saveStoreAsync(s);
      return s;
    }
    const itemsByBill = new Map<string, Bill['items']>();
    for (const r of billItems) {
      const bid = String(r.bill_id);
      const list = itemsByBill.get(bid) ?? [];
      list.push({
        variantId: String(r.variant_id), productId: String(r.product_id),
        name: String(r.name), designNumber: String(r.design_number),
        size: String(r.size), colour: String(r.colour ?? '-'),
        category: r.category as Bill['items'][number]['category'],
        qty: num(r.qty, 1), originalPrice: num(r.original_price),
        billedPrice: num(r.billed_price),
        discountType: (r.discount_type as Bill['items'][number]['discountType']) ?? 'none',
        discountValue: num(r.discount_value), lineTotal: num(r.line_total),
      });
      itemsByBill.set(bid, list);
    }
    // A bill that was deleted (tombstoned) and then re-created by a
    // stale whole-store save must not show up again on load.
    // (tombstones were already fetched above, before the seeding check.)
    const store: StoreData = {
      products: products.map((r) => ({
        id: String(r.id), name: String(r.name), designNumber: String(r.design_number),
        category: r.category as Product['category'], colour: String(r.colour ?? '-'),
        purchasePrice: num(r.purchase_price), sellingPrice: num(r.selling_price),
        createdAt: String(r.created_at),
      })),
      variants: variants.map((r) => ({
        id: String(r.id), productId: String(r.product_id), size: String(r.size),
        barcode: String(r.barcode), quantity: num(r.quantity),
      })),
      customers: customers.map((r) => ({
        id: String(r.id), name: String(r.name), mobile: String(r.mobile),
        createdAt: String(r.created_at),
      })),
      bills: bills.map((r) => ({
        id: String(r.id), billNo: String(r.bill_no), date: String(r.date),
        customerName: String(r.customer_name ?? ''), customerMobile: String(r.customer_mobile ?? ''),
        items: itemsByBill.get(String(r.id)) ?? [],
        subtotal: num(r.subtotal), totalDiscount: num(r.total_discount),
        total: num(r.total), paymentMethod: r.payment_method as Bill['paymentMethod'],
        createdAt: String(r.created_at),
      })),
      returns: returns.map((r) => ({
        id: String(r.id), billId: String(r.bill_id), billNo: String(r.bill_no),
        variantId: String(r.variant_id), productName: String(r.product_name),
        size: String(r.size), qty: num(r.qty, 1), amount: num(r.amount),
        date: String(r.date), kind: r.kind as ReturnRecord['kind'],
      })),
      stockIns: stockIns.map((r) => ({
        id: String(r.id), variantId: String(r.variant_id), productName: String(r.product_name),
        designNumber: String(r.design_number), size: String(r.size),
        qty: num(r.qty), date: String(r.date),
      })),
      nextDesignNumber: num(meta.data?.next_design_number, 89010007),
      nextBillNo: num(meta.data?.next_bill_no, 1003),
    };
    return stripDeletedBills(store, tombstones);
  } catch (e) {
    // Shared DB unreachable (offline / wrong keys / wrong URL): fall back
    // to local data so the shop can keep billing, and surface the error
    // in the console — and remember it, so the Dashboard can warn that
    // the data shown is local only instead of claiming "Shared database".
    console.error('Supabase load failed, using local data:', e);
    lastSupabaseLoadError = sbMessage(e);
    return stripDeletedBills(loadStore(), localTombstones());
  }
}

/** Write the whole store to Supabase (upsert + delete rows that are gone),
 *  or to localStorage when Supabase is not configured. */
export async function saveStoreAsync(data: StoreData): Promise<void> {
  const sb = getSupabase();
  if (!sb) { saveStore(stripDeletedBills(data, localTombstones())); return; }
  // Strip tombstoned bills BEFORE upserting anything: a stale snapshot
  // (a page loaded before a bill was deleted) must never re-create a
  // deleted bill or its bill_items in Supabase. A new bill is never
  // tombstoned, so genuine new bills are still saved.
  const tombstones = await getDeletedBills();
  const clean = stripDeletedBills(data, tombstones);
  if (tombstones.length) {
    const tombIds = tombstones.map((t) => t.id);
    const { error } = await sb.from('bill_items').delete().in('bill_id', tombIds);
    if (error) console.warn('Could not delete bill_items of deleted bills:', error);
  }
  data = clean;
  const delNotIn = async (table: string, ids: string[]) => {
    // Delete rows whose id is not in the current data (e.g. deleted product).
    const { data: existing } = await sb.from(table).select('id');
    const stale = (existing ?? []).map((r) => String(r.id)).filter((id) => !ids.includes(id));
    if (stale.length) {
      const { error } = await sb.from(table).delete().in('id', stale);
      if (error) throw error;
    }
  };
  await sb.from('products').upsert(data.products.map((p) => ({
    id: p.id, name: p.name, design_number: p.designNumber, category: p.category,
    colour: p.colour, purchase_price: p.purchasePrice, selling_price: p.sellingPrice,
    created_at: p.createdAt,
  })));
  await sb.from('variants').upsert(data.variants.map((v) => ({
    id: v.id, product_id: v.productId, size: v.size, barcode: v.barcode, quantity: v.quantity,
  })));
  await sb.from('customers').upsert(data.customers.map((c) => ({
    id: c.id, name: c.name, mobile: c.mobile, created_at: c.createdAt,
  })));
  await sb.from('bills').upsert(data.bills.map((b) => ({
    id: b.id, bill_no: b.billNo, date: b.date, customer_name: b.customerName,
    customer_mobile: b.customerMobile, subtotal: b.subtotal,
    total_discount: b.totalDiscount, total: b.total,
    payment_method: b.paymentMethod, created_at: b.createdAt,
  })));
  // Bill items: keep the table in sync with the bills that still exist.
  // Delete rows for bills/items that are gone (e.g. a deleted bill),
  // then upsert the current items. The old code only deleted items
  // belonging to bills still in the list, so a deleted bill's items
  // stayed in Supabase as orphans.
  const billIds = data.bills.map((b) => b.id);
  const items = data.bills.flatMap((b) => b.items.map((it, i) => ({
    id: `${b.id}-${i}`, bill_id: b.id, variant_id: it.variantId, product_id: it.productId,
    name: it.name, design_number: it.designNumber, size: it.size, colour: it.colour,
    category: it.category, qty: it.qty, original_price: it.originalPrice,
    billed_price: it.billedPrice, discount_type: it.discountType,
    discount_value: it.discountValue, line_total: it.lineTotal,
  })));
  const { data: existingItems } = await sb.from('bill_items').select('id');
  const currentItemIds = new Set(items.map((it) => it.id));
  const staleItems = (existingItems ?? []).map((r) => String(r.id)).filter((id) => !currentItemIds.has(id));
  if (staleItems.length) {
    const { error } = await sb.from('bill_items').delete().in('id', staleItems);
    if (error) throw error;
  }
  if (items.length) {
    const { error } = await sb.from('bill_items').upsert(items);
    if (error) throw error;
  }
  await sb.from('returns').upsert(data.returns.map((r) => ({
    id: r.id, bill_id: r.billId, bill_no: r.billNo, variant_id: r.variantId,
    product_name: r.productName, size: r.size, qty: r.qty, amount: r.amount,
    date: r.date, kind: r.kind,
  })));
  await sb.from('stock_ins').upsert(data.stockIns.map((s) => ({
    id: s.id, variant_id: s.variantId, product_name: s.productName,
    design_number: s.designNumber, size: s.size, qty: s.qty, date: s.date,
  })));
  await sb.from('meta').upsert({
    id: 'store', next_design_number: data.nextDesignNumber, next_bill_no: data.nextBillNo,
  });
  await delNotIn('products', data.products.map((p) => p.id));
  await delNotIn('variants', data.variants.map((v) => v.id));
  await delNotIn('customers', data.customers.map((c) => c.id));
  await delNotIn('bills', billIds);
  await delNotIn('returns', data.returns.map((r) => r.id));
  await delNotIn('stock_ins', data.stockIns.map((s) => s.id));
  // Keep a local copy too, so the app still works offline after a load.
  saveStore(data);
}

/**
 * Atomic stock change in Supabase: billing calls it with -qty, returns
 * and Stock In with +qty. The Postgres function adjust_variant_stock
 * (supabase/schema.sql) does the UPDATE inside the database, so two
 * phones selling the same size at the same moment cannot both read the
 * old stock and both succeed — each call subtracts from the value
 * actually stored at that moment, and stock never goes below 0.
 * Returns the new quantity, or null in local mode (the page already
 * changed the quantity in its local copy) / on error.
 */
export async function adjustVariantStock(variantId: string, delta: number): Promise<number | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.rpc('adjust_variant_stock', {
    p_variant_id: variantId, p_delta: delta,
  });
  if (error) { console.error('adjust_variant_stock failed:', error); return null; }
  return typeof data === 'number' ? data : null;
}

/**
 * Save a new store state AND change stock atomically.
 * `next` must contain the new bills/customers/records but the OLD variant
 * quantities — this helper applies the stock change itself, so it is
 * never applied twice. `adjustments` are e.g. billing: -qty per item,
 * return: +1, Stock In: +qty.
 * - Local mode: quantities are changed in the local copy and saved.
 * - Shared mode: the bill/records are saved first, then each stock
 *   change goes through the Postgres adjust_variant_stock function
 *   (atomic in the database). If that function is missing/fails, it
 *   falls back to writing the adjusted quantities directly.
 * Returns the store state to show on screen (re-loaded from Supabase
 * in shared mode, so it includes any sale the other phone just made).
 */
export async function commitStoreWithStock(
  next: StoreData,
  adjustments: { variantId: string; delta: number }[],
): Promise<StoreData> {
  const applyLocally = (d: StoreData): StoreData => ({
    ...d,
    variants: d.variants.map((v) => {
      const a = adjustments.find((x) => x.variantId === v.id);
      return a ? { ...v, quantity: Math.max(0, v.quantity + a.delta) } : v;
    }),
  });
  if (!isSupabaseConfigured()) {
    const out = stripDeletedBills(applyLocally(next), localTombstones());
    saveStore(out);
    return out;
  }
  await saveStoreAsync(next);
  let ok = true;
  for (const a of adjustments) {
    const r = await adjustVariantStock(a.variantId, a.delta);
    if (r === null) ok = false;
  }
  if (!ok) {
    const out = applyLocally(next);
    await saveStoreAsync(out);
    return out;
  }
  return loadStoreAsync();
}

export interface DeleteBillResult {
  /** Store state to show on screen after the delete. */
  data: StoreData;
  /** False when the bill was deleted but its stock could not be
   *  restored automatically — the screen then says so, instead of
   *  pretending the restore worked. */
  stockRestored: boolean;
  /** Human-readable detail when stock could not be restored. */
  stockError?: string;
}

function sbMessage(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message);
  return String(e);
}

function sbCode(e: unknown): string {
  if (e && typeof e === 'object' && 'code' in e) return String((e as { code: unknown }).code);
  return '';
}

/** True for PostgREST PGRST125 "Invalid path specified in request URL".
 *  That error means the Supabase URL the client was built with already
 *  contains a path — in practice, /rest/v1 (the user pasted the
 *  "RESTful endpoint" instead of the bare Project URL), or the dashboard
 *  address. It is NOT a missing table/function, and it is NOT fixed by
 *  re-running schema.sql Part 3 — every Supabase call fails with it,
 *  including the plain deletes in deleteBill(). */
export function isInvalidPathError(e: unknown): boolean {
  const msg = sbMessage(e);
  return sbCode(e) === 'PGRST125' || /Invalid path specified in request URL/i.test(msg);
}

/** Error text for a failed Supabase delete that tells the user which
 *  of the two causes it is, instead of always blaming Part 3:
 *  (a) Invalid path / PGRST125 → the URL in .env.local is wrong;
 *  (b) anything else → Part 3 / access rules may not have run. */
function deleteSupabaseError(e: unknown): Error {
  if (isInvalidPathError(e)) {
    const problem = supabaseUrlProblem();
    return new Error(
      `Could not delete the bill from Supabase (Invalid path specified in request URL). ` +
        `This means the Supabase URL is wrong — ${problem ?? 'it must be just the Project URL: https://<your-project-ref>.supabase.co, without /rest/v1 and without /dashboard'}. ` +
        `The app now strips a stray /rest/v1 automatically, so first stop the dev server (Ctrl+C) and run 'npm run dev' again to pick up the fix; if it still fails, open .env.local and set NEXT_PUBLIC_SUPABASE_URL to the bare Project URL from Supabase → Project Settings → API → Project URL, save, restart, then Refresh data and try again. Re-running schema.sql Part 3 will NOT fix this error.`,
    );
  }
  return new Error(
    `Could not delete the bill from Supabase (${sbMessage(e)}). In Supabase, run supabase/schema.sql Part 3 again in the SQL Editor (it creates the stock function and the access rules), then Refresh data and try again.`,
  );
}

/** Restore stock for one variant in shared mode.
 *  Tries the atomic Postgres function first; if it is missing or the
 *  call is not allowed (e.g. schema.sql Part 3 was never run in the
 *  Supabase SQL Editor), falls back to a direct read + update of the
 *  variant row. Returns ok:false with the reason instead of failing
 *  silently, so the caller can tell the user. */
async function restoreStockShared(variantId: string, delta: number): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabase();
  if (!sb) return { ok: true };
  const rpc = await adjustVariantStock(variantId, delta);
  if (rpc !== null) return { ok: true };
  // The RPC failed. If it failed with "Invalid path" (PGRST125) the
  // direct read below will fail the same way — the Supabase URL in
  // .env.local is wrong (e.g. it ends in /rest/v1), not a missing
  // function. The user confirmed all 3 schema parts were pasted, so
  // a missing adjust_variant_stock function is NOT assumed here.
  // Fall back to a direct read + update (covers a genuinely missing
  // function), but name a URL problem clearly if that is what it is.
  const { data: row, error: readErr } = await sb.from('variants').select('quantity').eq('id', variantId).maybeSingle();
  if (readErr) {
    return {
      ok: false,
      error: isInvalidPathError(readErr)
        ? `Supabase URL problem (Invalid path): ${supabaseUrlProblem() ?? 'NEXT_PUBLIC_SUPABASE_URL must be just https://<your-project-ref>.supabase.co, without /rest/v1'} — fix .env.local and restart npm run dev`
        : sbMessage(readErr),
    };
  }
  if (!row) return { ok: false, error: `variant ${variantId} not found in Supabase` };
  const { error: updErr } = await sb.from('variants').update({ quantity: Math.max(0, Number(row.quantity ?? 0) + delta) }).eq('id', variantId);
  if (updErr) {
    return {
      ok: false,
      error: isInvalidPathError(updErr)
        ? `Supabase URL problem (Invalid path): ${supabaseUrlProblem() ?? 'NEXT_PUBLIC_SUPABASE_URL must be just https://<your-project-ref>.supabase.co, without /rest/v1'} — fix .env.local and restart npm run dev`
        : sbMessage(updErr),
    };
  }
  return { ok: true };
}

/**
 * Delete a bill and restore its stock.
 * - The bill and its bill_items are deleted directly in Supabase
 *   (shared mode), with every step checked — or from localStorage
 *   in local mode. The customer and the product are NOT deleted.
 * - Each item's quantity is added back to its variant. If stock
 *   restore fails, the bill is STILL deleted and the result says so
 *   (stockRestored:false), instead of the whole delete failing.
 * - Today's Sales / total sales / Bills Generated / Reports / Recent
 *   bills are all computed from data.bills, so they update immediately
 *   once the returned store is shown; the other phone sees the change
 *   after Refresh data (it re-loads from Supabase).
 *
 * Why this was rewritten: the old code deleted a bill by saving the
 * whole store (about 15 Supabase calls, most of them ignoring errors)
 * and let one failed stock-restore call abort the whole delete — so
 * after confirming, nothing happened and the only sign was a small
 * grey line. A failed delete now throws a clear error naming the
 * Supabase problem instead.
 * Returns the store state to show on screen, plus stock status.
 */
export async function deleteBill(data: StoreData, billId: string): Promise<DeleteBillResult> {
  const bill = data.bills.find((b) => b.id === billId);
  if (!bill) return { data, stockRestored: true };
  const next: StoreData = { ...data, bills: data.bills.filter((b) => b.id !== billId) };
  // Restore stock per item; combine items of the same variant into one
  // adjustment so a variant is only adjusted once.
  const byVariant = new Map<string, number>();
  for (const it of bill.items) {
    byVariant.set(it.variantId, (byVariant.get(it.variantId) ?? 0) + it.qty);
  }
  const adjustments = [...byVariant.entries()].map(([variantId, qty]) => ({ variantId, delta: qty }));

  // Local mode: change quantities in the local copy and save.
  if (!isSupabaseConfigured()) {
    saveLocalTombstone({ id: billId, billNo: bill.billNo, deletedAt: new Date().toISOString() });
    const out: StoreData = stripDeletedBills({
      ...next,
      variants: next.variants.map((v) => {
        const a = adjustments.find((x) => x.variantId === v.id);
        return a ? { ...v, quantity: Math.max(0, v.quantity + a.delta) } : v;
      }),
    }, localTombstones());
    saveStore(out);
    return { data: out, stockRestored: true };
  }

  // Shared mode: delete the bill directly, checking every step.
  const sb = getSupabase()!;
  const { error: itemsErr } = await sb.from('bill_items').delete().eq('bill_id', billId);
  if (itemsErr) {
    console.error('Delete bill: could not delete bill_items from Supabase:', itemsErr);
    // Part 3 was confirmed pasted and run by the user, so do NOT blame
    // it here: an "Invalid path" (PGRST125) error is a wrong Supabase
    // URL in .env.local, and deleteSupabaseError() says so.
    throw deleteSupabaseError(itemsErr);
  }
  const { error: billErr } = await sb.from('bills').delete().eq('id', billId);
  if (billErr) {
    console.error('Delete bill: could not delete bill from Supabase:', billErr);
    throw deleteSupabaseError(billErr);
  }
  // Record the tombstone NOW, before anything else can re-save this
  // bill: any later whole-store save (stale page, other phone) will
  // strip this bill from its snapshot instead of upserting it back.
  await recordDeletedBill(billId, bill.billNo);
  // Stock restore is best-effort now: a failure here must not undo the delete.
  const restored = new Set<string>();
  let stockError: string | undefined;
  for (const a of adjustments) {
    const r = await restoreStockShared(a.variantId, a.delta);
    if (r.ok) restored.add(a.variantId);
    else { stockError = r.error; console.error('Delete bill: stock restore failed for', a.variantId, r.error); }
  }
  const stockRestored = stockError === undefined;
  // Local copy, with only the stock that was actually restored applied,
  // so the screen shows the delete even if the reload falls back to local data.
  const localNext: StoreData = {
    ...next,
    variants: next.variants.map((v) => {
      const a = adjustments.find((x) => x.variantId === v.id);
      return a && restored.has(v.id) ? { ...v, quantity: Math.max(0, v.quantity + a.delta) } : v;
    }),
  };
  saveStore(localNext);
  const reloaded = await loadStoreAsync();
  return { data: reloaded, stockRestored, stockError };
}

/**
 * Delete a product and all its sizes (variants).
 * - Shared mode: deletes the variants and the product directly in
 *   Supabase and then re-loads from Supabase. It NEVER calls
 *   saveStoreAsync(), so it cannot re-save — and therefore cannot
 *   resurrect — any bill, however stale the page's snapshot is.
 *   This is the fix for "deleted bill reappears after I delete some
 *   products" on the phone: the old code saved the whole store from
 *   the Products page's stale snapshot, upserting the deleted bill
 *   back into Supabase.
 * - Local mode: filters the product/variants out of the local copy.
 * Bills, customers and returns are untouched. Returns the store state
 * to show on screen. Throws on a Supabase error.
 */
export async function deleteProduct(data: StoreData, productId: string): Promise<StoreData> {
  if (!isSupabaseConfigured()) {
    // Strip tombstoned bills from the (possibly stale) snapshot first:
    // building the result from the raw snapshot would re-save a bill
    // that was deleted earlier — the exact bug this fix addresses.
    const clean = stripDeletedBills(data, localTombstones());
    const out: StoreData = {
      ...clean,
      products: clean.products.filter((p) => p.id !== productId),
      variants: clean.variants.filter((v) => v.productId !== productId),
    };
    saveStore(out);
    return out;
  }
  const sb = getSupabase()!;
  const { error: vErr } = await sb.from('variants').delete().eq('product_id', productId);
  if (vErr) throw new Error(`Could not delete the product's sizes from Supabase (${sbMessage(vErr)}).`);
  const { error: pErr } = await sb.from('products').delete().eq('id', productId);
  if (pErr) throw new Error(`Could not delete the product from Supabase (${sbMessage(pErr)}).`);
  return loadStoreAsync();
}

export function nextDesign(data: StoreData): string {
  return generateDesignNumber(data.nextDesignNumber);
}

export function productById(data: StoreData, id: string): Product | undefined {
  return data.products.find((p) => p.id === id);
}

export function variantsForProduct(data: StoreData, productId: string): Variant[] {
  return data.variants.filter((v) => v.productId === productId);
}

export function variantByBarcode(data: StoreData, barcode: string): Variant | undefined {
  return data.variants.find((v) => v.barcode === barcode.trim());
}

// Serial-number lookup — same thing, new name. The QR code encodes the
// serial number, so scanning a QR reads it and this finds the variant.
export const variantBySerialNumber = variantByBarcode;

export function customerBills(data: StoreData, mobile: string): Bill[] {
  return data.bills.filter((b) => b.customerMobile === mobile);
}

export function billCountForCustomer(data: StoreData, mobile: string): number {
  return customerBills(data, mobile).length;
}
