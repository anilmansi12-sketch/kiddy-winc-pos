-- KIDDY WINC POS — shared database schema (Supabase / Postgres)
-- Run this once in the Supabase dashboard: SQL Editor -> New query ->
-- paste this whole file -> Run. Safe to re-run: it uses IF NOT EXISTS.
--
-- Tables mirror lib/types.ts. The stored field `barcode` holds the
-- QR serial number: design number (8 digits) + 2-digit size suffix,
-- e.g. design 89012345, size S -> serial "8901234501". The QR code
-- encodes exactly that serial string. The name `barcode` is kept so
-- existing data and the app code keep working.

create table if not exists products (
  id text primary key,
  name text not null,
  design_number text not null unique,
  category text not null check (category in ('Kidswear', 'Womenswear')),
  colour text not null default '-',
  purchase_price numeric not null default 0,
  selling_price numeric not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists variants (
  id text primary key,
  product_id text not null references products(id) on delete cascade,
  size text not null,
  barcode text not null unique, -- serial number, e.g. 8901234501
  quantity integer not null default 0 check (quantity >= 0)
);
create index if not exists variants_product_id_idx on variants(product_id);
create index if not exists variants_barcode_idx on variants(barcode);

create table if not exists customers (
  id text primary key,
  name text not null,
  mobile text not null,
  created_at timestamptz not null default now()
);
create index if not exists customers_mobile_idx on customers(mobile);

create table if not exists bills (
  id text primary key,
  bill_no text not null unique,
  date timestamptz not null,
  customer_name text not null default '',
  customer_mobile text not null default '',
  subtotal numeric not null default 0,
  total_discount numeric not null default 0,
  total numeric not null default 0,
  payment_method text not null check (payment_method in ('Cash', 'UPI')),
  created_at timestamptz not null default now()
);

create table if not exists bill_items (
  id text primary key,
  bill_id text not null references bills(id) on delete cascade,
  variant_id text not null,
  product_id text not null,
  name text not null,
  design_number text not null,
  size text not null,
  colour text not null default '-',
  category text not null,
  qty integer not null default 1,
  original_price numeric not null default 0,
  billed_price numeric not null default 0,
  discount_type text not null default 'none' check (discount_type in ('none', 'percent', 'fixed')),
  discount_value numeric not null default 0,
  line_total numeric not null default 0
);
create index if not exists bill_items_bill_id_idx on bill_items(bill_id);

create table if not exists returns (
  id text primary key,
  bill_id text not null,
  bill_no text not null,
  variant_id text not null,
  product_name text not null,
  size text not null,
  qty integer not null default 1,
  amount numeric not null default 0,
  date timestamptz not null,
  kind text not null check (kind in ('return', 'exchange'))
);

create table if not exists stock_ins (
  id text primary key,
  variant_id text not null,
  product_name text not null,
  design_number text not null,
  size text not null,
  qty integer not null,
  date timestamptz not null
);

-- Deleted-bill tombstones. When a bill is deleted the app records its id
-- here, so a later whole-store save from a stale page snapshot (a page
-- loaded before the delete, on either phone) can never upsert that bill
-- back into `bills` / `bill_items`. Safe to re-run: IF NOT EXISTS.
create table if not exists deleted_bills (
  id text primary key,
  bill_no text not null default '',
  deleted_at timestamptz not null default now()
);

-- Single-row counters, so two phones never generate the same design
-- number or bill number: the app reads the row, uses the value, and
-- writes back the next one. (Keyed by a fixed id so there is only one row.)
create table if not exists meta (
  id text primary key,
  next_design_number integer not null default 89010001,
  next_bill_no integer not null default 1001
);
insert into meta (id, next_design_number, next_bill_no)
values ('store', 89010001, 1001)
on conflict (id) do nothing;

-- Atomic stock adjustment. Called by the app when a bill is completed
-- (-qty), a return is recorded (+qty) and stock is added (+qty).
-- The UPDATE runs inside Postgres, so two phones billing the same size
-- at the same moment cannot both read the old stock and both succeed:
-- each call subtracts from the value actually stored at that moment,
-- and quantity never goes below 0.
create or replace function adjust_variant_stock(p_variant_id text, p_delta integer)
returns integer
language sql
as $$
  update variants
  set quantity = greatest(0, quantity + p_delta)
  where id = p_variant_id
  returning quantity;
$$;

-- Row Level Security. The POS is protected by its own shared store
-- login (admin / kiddy123, changeable in the sidebar), not by Supabase
-- Auth, so the anon role needs read/write on these tables. Keep the
-- store password private. To lock this down further, enable Supabase
-- Auth and replace these policies with per-user policies.
alter table products enable row level security;
alter table variants enable row level security;
alter table customers enable row level security;
alter table bills enable row level security;
alter table bill_items enable row level security;
alter table returns enable row level security;
alter table stock_ins enable row level security;
alter table deleted_bills enable row level security;
alter table meta enable row level security;

drop policy if exists "anon all" on products;
drop policy if exists "anon all" on variants;
drop policy if exists "anon all" on customers;
drop policy if exists "anon all" on bills;
drop policy if exists "anon all" on bill_items;
drop policy if exists "anon all" on returns;
drop policy if exists "anon all" on stock_ins;
drop policy if exists "anon all" on deleted_bills;
drop policy if exists "anon all" on meta;

create policy "anon all" on products   for all to anon using (true) with check (true);
create policy "anon all" on variants   for all to anon using (true) with check (true);
create policy "anon all" on customers  for all to anon using (true) with check (true);
create policy "anon all" on bills      for all to anon using (true) with check (true);
create policy "anon all" on bill_items for all to anon using (true) with check (true);
create policy "anon all" on returns    for all to anon using (true) with check (true);
create policy "anon all" on stock_ins  for all to anon using (true) with check (true);
create policy "anon all" on deleted_bills for all to anon using (true) with check (true);
create policy "anon all" on meta       for all to anon using (true) with check (true);
