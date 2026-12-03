import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const module=readFileSync(new URL("../pos-payment-summary.js",import.meta.url),"utf8");
const start=html.indexOf('<script id="aibos-credit-pos-v1">');
const end=html.indexOf("</script>",start);
const pos=html.slice(start,end);

test("production Sell exposes Cash, MoMo and On-credit controls with customer details",()=>{
  assert.ok(start>=0&&end>start,"Production POS extension must load");
  for(const marker of ["salePaymentMethod","value='cash'","value='momo'","value='credit'","saleCreditName","saleCreditPhone","saleCreditDue","saleCreditAmount","saleReceiptNote"])
    assert.ok(pos.includes(marker),"Missing production POS field: "+marker);
});

test("production credit sale retains the existing snapshot and outbox sync flow",()=>{
  const handler=pos.slice(pos.indexOf("recordSale=async function(){"),pos.indexOf("printLastReceipt=function(){"));
  for(const marker of ["payment_method:method","credit_due_date:dueDate","customer_name_snapshot:customerName","customer_phone_snapshot:customerPhone","receipt_note:","await sheriSaveSnapshot()","await sheriQueue({type:'sale_cart_upsert',records:rows,stockChecks})"])
    assert.ok(handler.includes(marker),"Sale handler missing: "+marker);
  assert.ok(html.includes("async function sheriSyncSaleCartOperation(op)"));
  assert.ok(html.includes("async function sheriSyncOutbox()"));
});

test("customer credit repayments use the existing protected receipt RPC and owner/finance visibility",()=>{
  assert.ok(pos.includes("function renderCreditReminders()"));
  assert.ok(pos.includes("window.aibosCollectCredit=async function(id)"));
  assert.ok(pos.includes("shericeri_record_customer_receipt"));
  assert.ok(pos.includes("sheriCan('manage_finance')"));
  assert.ok(pos.includes("Refund or reverse those receipts before voiding the sale."));
});

test("thermal receipt supports 58mm and 80mm, cashier, shop phone and Kigali timestamp",()=>{
  for(const marker of ["setShopPhone","setReceiptWidth","58mm","80mm","Africa/Kigali","Cashier:","Thank you for doing business with us!","printSaleTransaction"])
    assert.ok(pos.includes(marker),"Missing receipt feature: "+marker);
});

test("payment summary parses and supports all three languages and date periods",()=>{
  assert.doesNotThrow(()=>new Script(module));
  for(const marker of ["en:{","fr:{","rw:{","daily","weekly","monthly","custom","aibosPayFrom","aibosPayTo","cash","momo","credit"])
    assert.ok(module.includes(marker),"Missing payment summary support: "+marker);
  assert.ok(html.includes('src="pos-payment-summary.js?v=3"'));
});
