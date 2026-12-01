create table business (id uuid primary key default gen_random_uuid(), name text not null, language text default 'en', created_at timestamptz default now());
create table app_user (id uuid primary key default gen_random_uuid(), business_id uuid references business, phone text unique not null, role text check (role in ('owner','staff')) default 'owner');
create table accountant (id uuid primary key default gen_random_uuid(), phone text unique, email text, name text);
create table accountant_business (accountant_id uuid references accountant, business_id uuid references business, primary key (accountant_id, business_id));
create table vendor (id uuid primary key default gen_random_uuid(), business_id uuid not null references business, name text not null, gstin text);
create table source_file (id uuid primary key default gen_random_uuid(), business_id uuid not null references business, storage_key text not null, mime text, channel text, created_at timestamptz default now());
create table bill (id uuid primary key default gen_random_uuid(), business_id uuid not null references business, vendor_id uuid references vendor, source_file_id uuid references source_file, status text not null check (status in ('received','posted','needs_ok','failed')), invoice_no text, bill_date date, taxable numeric(14,2), cgst numeric(14,2) default 0, sgst numeric(14,2) default 0, igst numeric(14,2) default 0, total numeric(14,2), category text, confidence jsonb, reasons text[], created_at timestamptz default now());
create unique index bill_dup on bill (business_id, vendor_id, lower(invoice_no)) where status = 'posted' and invoice_no is not null;
create table bill_line (id uuid primary key default gen_random_uuid(), bill_id uuid not null references bill on delete cascade, business_id uuid not null, description text, qty numeric, amount numeric(14,2));
create table ledger_entry (id uuid primary key default gen_random_uuid(), business_id uuid not null references business, bill_id uuid references bill, source_file_id uuid not null references source_file, type text not null check (type in ('money_in','money_out')), amount numeric(14,2) not null, entry_date date not null, memo text);
create table correction_log (id uuid primary key default gen_random_uuid(), business_id uuid not null references business, bill_id uuid references bill, field text, old_value text, new_value text, actor text, at timestamptz default now());
create table month_pack (id uuid primary key default gen_random_uuid(), business_id uuid not null references business, month text not null, storage_key text, created_at timestamptz default now());
create table message_log (id uuid primary key default gen_random_uuid(), business_id uuid references business, direction text, wa_message_id text unique, kind text, at timestamptz default now());
-- Per-business isolation enforced in the database: the app sets `set local app.business_id = '<uuid>'` per request.
do $$ declare t text; begin
 foreach t in array array['vendor','source_file','bill','bill_line','ledger_entry','correction_log','month_pack'] loop
  execute format('alter table %I enable row level security', t);
  execute format('alter table %I force row level security', t);
  execute format('create policy iso on %I using (business_id = current_setting(''app.business_id'')::uuid)', t);
 end loop; end $$;
