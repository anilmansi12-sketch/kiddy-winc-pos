# KIDDY WINC POS — Retail Billing & Inventory Management

Kidswear & Womenswear store POS. Next.js (App Router) + React + TypeScript,
QR codes (`qrcode` package) encoding the serial number, localStorage for data,
jsPDF for bill PDFs in the browser, WhatsApp sharing via wa.me.

## Login

The POS opens on a login page — the Dashboard and all other pages
(Products, QR Generator, New Bill, Inventory, Stock In,
Customers, Sales Reports, Returns) are protected. If you are not
logged in you are sent to `/login`.

- **Default login — Username: `admin` · Password: `kiddy123`**
- The login is shown on the login page itself, so you will not get locked out on first use.
- Your session is saved in localStorage (`kiddy-winc-auth-v1`), so refreshing the page or closing and reopening the browser does **not** log you out.
- **Log out** from the button at the bottom of the sidebar.
- **Change password:** in the sidebar, click **Change password**, enter the current password, then the new password twice and save. The new password is stored in localStorage (`kiddy-winc-credentials-v1`) and the default `kiddy123` stops working. Only the one owner account exists — there is no separate staff login.
- **Forgot the password?** In the browser console run `localStorage.removeItem('kiddy-winc-credentials-v1')` and reload — the default `admin` / `kiddy123` login is restored. (Your products, bills and stock are in a separate key and are not affected.)

## Shared database — two phones, same bills and stock ⭐ NEW

**The problem this solves:** the old version saved everything in each phone's browser (localStorage), so a bill made on Phone 1 never showed on Phone 2 and stock was different on each phone. Now the data lives in **Supabase** (free Postgres database in the cloud). Both phones log in with the **same store login** (`admin` / `kiddy123`, changeable in the sidebar) and read/write the **same** products, variants, bills, customers, returns and stock.

**How sharing works**
- Products, variants (size-wise stock + serial number), bills, bill items, customers, returns and stock-ins are stored in Supabase tables — see `supabase/schema.sql` (products, variants, customers, bills, bill_items, returns, stock_ins, meta).
- Every page loads with `loadStoreAsync()` and saves with `saveStoreAsync()` (`lib/store.ts`). If Supabase is **not** configured, the app falls back to localStorage on that device only — it still works for testing, but the phones will **not** share data. The Dashboard shows which mode you are in: “✅ Shared database (Supabase)” or “⚠️ Local only”.
- **Stock is updated atomically:** billing, returns and Stock In do not just overwrite the stock number. They call the Postgres function `adjust_variant_stock()` in `supabase/schema.sql`, which does `UPDATE variants SET quantity = GREATEST(0, quantity + delta)` inside the database. So if both phones sell the last piece of the same size at the same moment, the database subtracts from the real stored stock each time instead of both phones reading the old number and both succeeding. Stock never goes below 0. If that function is missing, the app falls back to writing the adjusted quantity directly.
- **Login is shared, password is per phone:** the store login is the same account on both phones. The session (logged in on this phone) and the password are kept in each phone's localStorage, so if you change the password in the sidebar, change it on the main phone and tell the second phone the new password.
- **Bill PDFs:** still generated in the browser with jsPDF; if Supabase is configured, `lib/pdf.ts` can also upload the PDF to Supabase Storage (see the hook there).

### Setup — Supabase (do this once, ~10 minutes)

1. **Create a free Supabase project:** go to https://supabase.com → Start your project → New project → pick a name (e.g. `kiddy-winc-pos`), a database password (save it somewhere), a region near you (e.g. Mumbai / Singapore) → Create project. Wait for it to finish.
2. **Create the tables:** in Supabase, open **SQL Editor** → **New query** → open `supabase/schema.sql` from this project, copy the whole file, paste it, click **Run**. You should see “Success. No rows returned”. This creates the 8 tables, the `adjust_variant_stock()` function, and Row Level Security policies.
3. **Copy your keys:** in Supabase, open **Project Settings → API** → copy the **Project URL** and the **anon public** key (in the new dashboard it is called the **publishable** key, starting `sb_publishable_…` — that format works with the installed `@supabase/supabase-js` 2.120.0, no upgrade needed). Copy the **Project URL only** — `https://<your-project-ref>.supabase.co` — do **not** copy the “RESTful endpoint” (`…/rest/v1`) shown on the same page, and do not copy the dashboard address. A URL ending in `/rest/v1` makes every Supabase call fail with “Invalid path specified in request URL” (PostgREST PGRST125).
4. **Tell the app (local test):** in the project folder, copy `.env.example` to `.env.local` and paste your values:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```
   Never put real keys in the zip or in GitHub — `.env.local` is ignored by git (see `.gitignore`).
5. **Run and test on two devices:** `npm install`, then `npm run dev`. Open http://localhost:3000, log in, add a product or make a bill — then open the same app on the second phone (see “Deploy to Vercel” below) and check the bill/stock is there. Use the **Refresh data** button on the Dashboard (or reopen the page) to pull the latest data from the other phone.
6. **Deploy to Vercel (so both phones can open it anywhere):**
   - Push this folder to GitHub (create a new repository, upload the files — do **not** include `.env.local` or `node_modules`).
   - Go to https://vercel.com → Add New → Project → Import the GitHub repository → in **Environment Variables** add the same two variables (`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`) → Deploy.
   - Vercel gives you a link like `https://kiddy-winc-pos.vercel.app`. Open it on **both phones in Safari**, log in with `admin` / `kiddy123`, then Share → **Add to Home Screen** on each phone. That link is HTTPS, so QR camera scanning works on iPhone.
   - Every time you change the code and push to GitHub, Vercel redeploys automatically. **Important:** the deployed app reads the env vars from Vercel, not from your laptop — if you change Supabase keys, update them in Vercel too and redeploy.

### Moving your existing local data to Supabase
If you already have products/bills saved in a browser (localStorage) and want them in the shared database: open the POS on that browser **before** adding the Supabase keys, note that data is local only — there is no automatic one-click migration in this version. The simplest way is to set up Supabase first (steps above), then re-add your products once in the shared app; the seed data (6 products, 3 customers, 2 sample bills) is created automatically only the first time the shared database has never been used — deleting all products/bills afterwards does not bring it back. If you have a lot of existing data to move, tell me and I can add a “Migrate local data to Supabase” button.

## Today's sales reset each day — and deleting a bill

**Today's Sales resets every day, automatically.** Today's Sales, Bills Generated today (Dashboard) and Today's Sales (Sales Reports) count only bills made **today, midnight to midnight in your local time**. There is no stored daily total and nothing to reset by hand: tomorrow there are no bills dated tomorrow yet, so the totals are ₹0 / 0 bills until the first sale of the new day. Total Sales, Monthly Sales and product/category totals are all-time / that month and are not reset.

Why local time matters: the dates used to be compared in UTC, so a bill made at 2am IST counted as the previous day and the totals reset at 5:30am IST instead of midnight. Now `lib/billing.ts` (`todayISO()`, `isSameDay()`, `isSameMonth()`, `currentMonthISO()`) compares the **local** calendar day/month of each bill's date, in both localStorage mode and Supabase shared mode — both store the same ISO bill date and compare it the same way.

**How to test the daily reset:** make a bill today and check Today's Sales, then change the phone/laptop date to tomorrow (or just wait until tomorrow) and reload the Dashboard — Today's Sales should be ₹0 and Bills Generated today 0, while Total Sales still shows yesterday's bill. Remember to set the date back afterwards.

**Delete a bill:** in **Recent bills** (Dashboard) or **Daily sales** (Sales Reports) every bill has a **Delete** button. Click it, confirm **“Delete this bill? Stock will be restored”**, and the POS will:
- delete the bill and its bill items directly (from Supabase in shared mode, from localStorage in local mode),
- add each item's quantity back to its variant's stock (atomic `adjust_variant_stock()` first, direct update as fallback), so stock is restored correctly even if both phones are selling at the same time,
- update Today's Sales, Total Sales, Bills Generated, Reports and Recent bills immediately. The other phone sees the change after **Refresh data** (Dashboard) or reopening the page.
- Only that bill is deleted — the customer and the product are kept, and any earlier return records for that bill stay as history.
- If a delete fails, the app now shows the real reason in a red box on the page (and in the browser console) instead of failing silently. If the bill is deleted but stock could not be restored, it says so in the message — check Inventory for that size.

**Delete button shows and confirms, but the bill stays, with a red “Invalid path specified in request URL” error?** That is PostgREST PGRST125 and it means the Supabase **URL** in `.env.local` is wrong — almost always because the “RESTful endpoint” (`https://<ref>.supabase.co/rest/v1`) was pasted instead of the bare Project URL. It is **not** a missing Part 3: all 3 schema parts were pasted and run, and Part 3 only creates the stock function / access rules. Fix: open `.env.local`, set `NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co` (no `/rest/v1`, no `/dashboard`), save, stop the dev server (Ctrl+C), run `npm run dev` again, click **Refresh data**, and try Delete again. The app now also strips a stray `/rest/v1` from the URL automatically, so a restart alone may already fix it. A different error (not “Invalid path”) after deleting can still mean Part 3 did not finish — then re-run `supabase/schema.sql` Part 3 in the SQL Editor until it says Success. Also make sure you are running the latest code — stop the old server before starting the new folder, or the old version keeps serving on port 3000. Note: the Dashboard saying “Shared database (Supabase)” only means the env vars are set; if Supabase calls are failing, the data shown is the local fallback — the Dashboard now shows a red warning in that case, with the actual error.

**How to test deleting a bill:** note a product's stock in Inventory and Today's Sales, delete one of today's bills from Recent bills, confirm, and check: the bill is gone from Recent bills and Reports, Today's Sales went down by that bill's total, and the stock for each item in that bill went back up by the billed quantity.

**A deleted bill reappears after deleting some products?** That was a bug, now fixed in two layers: (1) deleting a bill records it in a `deleted_bills` table in Supabase, no later save can bring it back, and deleting a product deletes only that product — it never re-saves bills; (2) New Bill, Stock In and Returns now also reload a fresh copy from Supabase before saving (they used to save their page's old snapshot whole, which could put a deleted bill back if the `deleted_bills` table had not been created yet). After updating the code, **re-run `supabase/schema.sql` once in the SQL Editor** (it is safe to re-run — it adds the `deleted_bills` table) and **redeploy to Vercel** (push to GitHub; Vercel redeploys automatically, or use Redeploy in Vercel). One note: a bill that already came back before this fix has no record of being deleted, so delete it once more after the update — after that it will stay deleted. Also, on the phone, fully close the POS (remove it from the app switcher) or remove and re-add the Home Screen icon before testing, so Safari does not keep running the old cached version.

**When I delete the last product, everything comes back (products and bills)?** That was a different bug, also now fixed. The app used to treat "no products in Supabase" as "first ever run" and re-seed the whole sample store — 6 products, 3 customers and 2 sample bills. Deleting the last product made the next load re-seed everything, including bills that had been deleted. Seeding now only happens on a database that has genuinely never been used (every table empty, no deleted-bill records, and the counters still at the values schema.sql first inserts). Deleting all products and all bills now leaves the store empty — nothing comes back. No schema.sql re-run is needed for this fix, just **redeploy to Vercel** (push to GitHub, or Redeploy in Vercel) and fully close the POS on the phone before testing, so Safari does not keep running the old cached version. Note: sample data that already came back before this fix is real data in Supabase now — delete those products/bills once more after the update and they will stay deleted.

## Features (all implemented)

- **Dashboard** — Today's sales, bills generated, total products, available stock. Simple, no low-stock cards.
- **Products** — Add / edit / delete / search. Categories: Kidswear, Womenswear. Name, colour, purchase price, selling price, sizes + quantity.
- **QR Generator — Option A (automatic)** — When you add a design, the POS auto-generates a unique 8-digit design number (starts 89010001, increments, never duplicates) and a QR code per size. Each QR code encodes the serial number: design + 2-digit suffix — S=01, M=02, L=03, XL=04, XXL=05, XXXL=06, 4XL=07, 5XL=08, 6XL=09, 7XL=10, custom sizes supported. Design number is common across sizes. 50×25 mm label with KIDDY WINC, product/design details, actual size, QR image, serial number below it, **no price**. Preview, Print, Download PNG.

  **What changed — barcode → QR:** the printed code is now a QR code instead of a CODE128 barcode. The serial-number format is **unchanged** — design 89012345, size S is still serial `8901234501`, and that QR code encodes exactly `8901234501`. Old serial numbers (e.g. `8901000102`) still work: scan the new QR label, or type the serial number, and the same product is found. The old `/barcode` page redirects to `/qr`.
- **New Bill** — **Scan QR** button (camera), USB / Bluetooth QR scanner, or type the serial number manually — see “QR scanning” below. Auto-identifies product, price, size. Edit price per item (billed price only — original selling price in inventory is preserved, actual billed price is saved in the sale). More menu per item: apply/remove discount, edit quantity, remove product. Discounts: % (5/10/15/custom) and fixed ₹ (50/100/custom). Bill summary: subtotal, individual discounts, total discount, final amount. Customer name + mobile optional. Payment: Cash or UPI, saved with the bill.
- **Inventory** — Search by name / design / serial number, filter by category, stock by size and colour, auto-updates after billing, restores after returns. **Design-wise size availability:** scan/enter any serial number of a design to see all sizes with quantity and status. Also has a **Scan QR** button.
- **Stock In** — Search by serial number/design, enter quantity received, adds to that size only. Also has a **Scan QR** button.

## QR scanning

There are 3 ways to enter a serial number — all do the same lookup:

1. **Camera scan — “📷 Scan QR” button** (New Bill, Inventory, Stock In). Click it, allow camera access, and point the camera at the QR code on the label so it is inside the green frame. On a successful scan the serial number is read from the QR code and the product is added / looked up automatically and the camera closes. This uses @zxing/browser `BrowserQRCodeReader` (pure JavaScript decoding), which works in Safari on iPhone — Safari has no built-in BarcodeDetector, so the old version could never decode there and often showed a black screen. The scanner tries the back camera first (1280×720), then falls back to any camera, waits until the video picture is actually live (track live and videoWidth > 0, with play() retries), and shows a status line — “Camera starting… / Camera live / Camera blocked” — with the real error, a “Try again” button, and a “Use manual entry instead” button. If decoding is unavailable, the camera preview stays live so you can read the number and type it in.
2. **USB / Bluetooth QR scanner** — click in the serial number field first, then scan the QR code. The scanner types the serial number and presses Enter, just like a keyboard. The product is added automatically, the field is cleared, and focus stays in the field so you can scan the next item straight away.
3. **Type it manually** — type the serial number in the field and press Enter (or click Add to Bill / Search).

If a scanned serial number is not found, the POS says “Serial number not found: …” — check the label, or add the product first in Products / QR Generator.

**iPhone camera scanning:** use Safari (not an in-app browser), open the POS over **HTTPS** (or `http://localhost:3000` on the laptop — plain HTTP at a LAN address like `http://192.168.x.x:3000` will NOT work, Safari blocks the camera there), tap **📷 Scan QR**, and tap **Allow** when Safari asks for camera permission. If the screen stays black: check Settings > Safari > Camera > Allow, make sure no other app is using the camera, close the scanner and tap Scan again. If it still fails, the scanner shows the exact error — or use a USB / Bluetooth QR scanner, or type the serial number.
- **Customers** — Add, name + mobile, search, purchase history, previous bills, Repeat customer badge (2+ bills).
- **Sales Reports** — Today / daily / monthly / total sales, number of bills, product-wise, category-wise, discount reports, Cash sales, UPI sales, total collection. Every bill in Daily sales has a **Delete** button (stock is restored, totals update).
- **Returns & Exchanges** — Search original bill, return a product (stock restored), exchange = return original + replacement via a separate New Bill. New Bill wording stays simple.
- **WhatsApp Bill Sharing** — After payment, Save Bill PDF (jsPDF in browser) and Share on WhatsApp via wa.me with the customer mobile and bill text.

## Tech

| Component | Technology |
|---|---|
| Frontend | Next.js 14 (App Router) |
| UI | React |
| Programming | TypeScript |
| QR generation | `qrcode` (QR code encodes the serial number) |
| Serial number format | design (8 digits) + size suffix (2 digits), unchanged |
| Data storage | **Supabase (shared)** when `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set — same bills/stock on both phones; otherwise localStorage (`kiddy-winc-pos-v1`) fallback, this device only |
| Bill PDF storage | jsPDF in browser; **optional** Supabase Storage — see `lib/pdf.ts` |
| Bill sharing | WhatsApp (wa.me) |

## Setup — VS Code, step by step

### 1. Prerequisites
- Node.js 18 or newer — check with `node -v`. Download from https://nodejs.org if needed.
- VS Code.

### 2. Open the project
File → Open Folder → select the `kiddy-winc-pos` folder (the one with `package.json` in it).

### 3. Install
In a VS Code terminal at the project root:
```bash
npm install
```

### 4. Run
```bash
npm run dev
```
Open http://localhost:3000 in Chrome. You will see the **login page** first — log in with `admin` / `kiddy123` (see Login above), then the Dashboard opens.

To build for production:
```bash
npm run build
npm run start
```

## Test data (seeded on first open)

- 6 products: 3 Kidswear, 3 Womenswear, with auto serial numbers 8901000101–8901000604 etc. (each with a QR code)
- 3 customers: Priya Sharma 9876543210, Anitha Rao 9123456789, Meera Nair 9988776655
- 2 bills today: KW-1001 (Cash, ₹1,048), KW-1002 (UPI, ₹999)

### How to test QR / bill
1. Products → Add a product, e.g. name “Kids Kurta - Green”, sizes S/M/L, quantities 5 each. Note the auto design number, e.g. 89010007.
2. QR Generator → select that product. Labels show e.g. S = 8901000701, M = 8901000702, each as a QR code encoding that serial number. Download a PNG label.
3. New Bill → click **📷 Scan QR** and point the camera at the QR code (Chrome/Edge, on localhost this works), or type/scan `8901000702` + Enter. The product appears with its selling price. Click Edit to change the billed price, More → Apply discount 10%. Add customer name/mobile (optional), choose Cash or UPI, Complete Bill. After each add, focus stays in the serial number field — scan the next item straight away.
4. Inventory → click **📷 Scan QR** (or enter `8901000702`) in Design-wise lookup — you will see all sizes and the M stock reduced by 1.
5. Stock In → click **📷 Scan QR** (or enter the same serial number), add 5 — only M increases.
6. Reports → see today's sales, Cash/UPI totals, product-wise sales.
7. Returns → search KW-1001, Return one item — stock is restored.
8. After a bill, Save Bill PDF and Share on WhatsApp.

### How to test on a second device (shared database)
Set up Supabase first (see “Shared database — two phones” above), then open the deployed Vercel link on the second phone in Safari and log in with the same store login. Make a bill on Phone 1, then tap **Refresh data** on Phone 2's Dashboard (or reopen the page) — the bill and the reduced stock appear there. Do **not** use the old same-Wi-Fi `http://192.168.x.x:3000` method for sharing: without Supabase each device has its own localStorage seed data, and plain HTTP also blocks the iPhone camera.

## File locations

```
kiddy-winc-pos/
  package.json, tsconfig.json, next.config.js, .gitignore, README.md
  app/layout.tsx, app/page.tsx (Dashboard), app/globals.css, app/login/page.tsx
  app/products/page.tsx, app/qr/page.tsx, app/bill/page.tsx
  app/inventory/page.tsx, app/stock-in/page.tsx, app/customers/page.tsx
  app/reports/page.tsx, app/returns/page.tsx
  lib/types.ts, lib/store.ts, lib/serial.ts, lib/billing.ts, lib/pdf.ts, lib/auth.ts, lib/supabase.ts
  supabase/schema.sql, .env.example
  components/Sidebar.tsx, components/AppShell.tsx, components/Label50x25.tsx, components/BillCart.tsx, components/QrScanner.tsx
```

## Optional Supabase Storage (bill PDFs)

By default bill PDFs are downloaded in the browser. Once Supabase is configured (see “Shared database” above), the same env vars let `uploadBillPdfToSupabase()` in `lib/pdf.ts` upload the PDF to Supabase Storage instead. If the env vars are not set, the app falls back to browser download.

## Reset data
In the browser console, run `localStorage.removeItem('kiddy-winc-pos-v1')` and reload — seed data returns. To also log out, run `localStorage.removeItem('kiddy-winc-auth-v1')`. To restore the default login, run `localStorage.removeItem('kiddy-winc-credentials-v1')`.
