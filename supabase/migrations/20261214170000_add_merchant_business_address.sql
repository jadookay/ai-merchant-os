-- Preview-only merchant receipt address. No production database is modified by this migration.
alter table public.merchants add column if not exists business_address text;
comment on column public.merchants.business_address is 'Merchant street/location address printed on customer receipts.';
