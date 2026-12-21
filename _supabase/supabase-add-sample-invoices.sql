-- =====================================================================
-- 샘플비 청구서 (sample_invoices)
-- - 일반 계산서와 분리된 테이블
-- - 사이즈 필드 없음
-- - 라인: 품명(제품) + 품목(공정) + 수량 + 단가
-- - 한 번만 실행 (멱등)
-- =====================================================================

create table if not exists sample_invoices (
  id                        uuid primary key default gen_random_uuid(),
  vendor_id                 uuid not null references vendors(id) on delete restrict,
  issue_date                date not null default current_date,
  supplier_business_number  text,
  supplier_name             text,
  supplier_ceo              text,
  supplier_address          text,
  bank_info                 text,
  notes                     text,
  vat_mode                  text default 'exclusive',  -- 'exclusive' = 부가세 별도 10% / 'none' = 부가세 없음
  created_at                timestamptz default now(),
  updated_at                timestamptz default now(),
  deleted_at                timestamptz
);

-- 이미 테이블이 있던 경우에도 컬럼 추가 (멱등)
alter table sample_invoices add column if not exists vat_mode text default 'exclusive';

create index if not exists idx_sample_invoices_vendor on sample_invoices(vendor_id) where deleted_at is null;
create index if not exists idx_sample_invoices_date   on sample_invoices(issue_date desc) where deleted_at is null;

create table if not exists sample_invoice_items (
  id                 uuid primary key default gen_random_uuid(),
  sample_invoice_id  uuid not null references sample_invoices(id) on delete cascade,
  line_date          date,
  product_name       text,
  item_name          text,
  quantity           numeric default 0,
  unit_price         numeric default 0,
  amount             numeric generated always as (quantity * unit_price) stored,
  sort_order         int default 0,
  created_at         timestamptz default now()
);

create index if not exists idx_sample_invoice_items_invoice on sample_invoice_items(sample_invoice_id);

-- RLS: anon 허용 (다른 테이블과 동일 패턴)
alter table sample_invoices       enable row level security;
alter table sample_invoice_items  enable row level security;

drop policy if exists "anon_all_sample_invoices"       on sample_invoices;
drop policy if exists "anon_all_sample_invoice_items"  on sample_invoice_items;

create policy "anon_all_sample_invoices"      on sample_invoices      for all to anon using (true) with check (true);
create policy "anon_all_sample_invoice_items" on sample_invoice_items for all to anon using (true) with check (true);
