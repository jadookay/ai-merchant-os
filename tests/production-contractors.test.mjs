import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const ui=readFileSync(new URL("../contractors.js",import.meta.url),"utf8");
const schema=readFileSync(new URL("../supabase/migrations/20261126083000_rwanda_contractors_consultants.sql",import.meta.url),"utf8");
const rra=readFileSync(new URL("../supabase/migrations/20261126090000_contractor_rra_notification_tracking.sql",import.meta.url),"utf8");
const wht=readFileSync(new URL("../supabase/migrations/20261126091000_contractor_wht_period_lock.sql",import.meta.url),"utf8");

test("production Command Center exposes the Contractors page and script",()=>{
  assert.ok(html.includes('id="contractors"'));
  assert.ok(html.includes('id="contractorsAppHost"'));
  assert.ok(html.includes("show('contractors')"));
  assert.ok(html.includes('src="contractors.js?v=1"'));
  assert.doesNotThrow(()=>new Script(ui));
});

test("contractor workflows require finance access and use server-side RPCs",()=>{
  for(const marker of ["sheriCan('manage_finance')","shericeri_register_contractor","shericeri_record_contractor_invoice","shericeri_record_contractor_payment","shericeri_record_contractor_wht_remittance","shericeri_mark_contractor_rra_notified"])
    assert.ok(ui.includes(marker),"Missing contractor control: "+marker);
});

test("contractor tables are tenant-isolated and direct writes are denied",()=>{
  for(const table of ["contractors","contractor_invoices","contractor_payments","contractor_wht_remittances"]){
    assert.ok(schema.includes("alter table public."+table+" enable row level security"));
    assert.ok(schema.includes("on public."+table+" for select to authenticated using(private.user_can_access_merchant(merchant_id,'manage_finance'))"));
  }
  assert.ok(schema.includes("revoke insert,update,delete on public.contractors,public.contractor_invoices,public.contractor_payments,public.contractor_wht_remittances from anon,authenticated"));
  assert.ok(schema.includes("grant execute on function public.shericeri_record_contractor_payment"));
});

test("contractor accounting validates contracts, withholding, balances and idempotency",()=>{
  for(const marker of ["'2050'","'2270'","'6000'","p_withholding_rate not in(0,0.15)","contractor_payment","v_remaining","pg_advisory_xact_lock","withholding_total"])
    assert.ok(schema.includes(marker),"Missing accounting safeguard: "+marker);
  assert.ok(wht.includes("pg_advisory_xact_lock"));
  assert.ok(wht.includes("contractor-wht:"));
  assert.ok(rra.includes("p_notified_on<v_start"));
});
