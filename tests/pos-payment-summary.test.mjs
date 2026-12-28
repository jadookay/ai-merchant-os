import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html=readFileSync(new URL("../preview-live/index.html",import.meta.url),"utf8");
const module=readFileSync(new URL("../preview-live/pos-payment-summary.js",import.meta.url),"utf8");
const worker=readFileSync(new URL("../preview-live/shericeri_v14_4_aibos_sync_sw.js",import.meta.url),"utf8");

test("isolated Sell screen loads the payment-method recovery and summary module",()=>{
  assert.ok(html.includes('src="pos-payment-summary.js?v=3"'));
  assert.ok(html.includes('V14.4.100 durable offline writes'));
  assert.ok(worker.includes("shericeri-preview-v14.4-aibos-sync-v108"));
  assert.ok(worker.includes("const RELEASE='V14.4.108'"));
});

test("POS payment module parses and supports English, French and Kinyarwanda",()=>{
  assert.doesNotThrow(()=>new Script(module));
  for(const key of ["en:{","fr:{","rw:{","salePaymentMethod","saleCreditName","saleCreditPhone","saleCreditDue","saleCreditAmount"])
    assert.ok(module.includes(key),"Missing POS payment UI support: "+key);
});

test("MoMo checkout captures the MTN/Airtel provider and optional transaction reference",()=>{
  for(const value of ["saleMobileMoneyFields","salePaymentProvider","mtn_momo","airtel_money","salePaymentReference","maxlength=\"160\"","provider:'Mobile Money provider'","reference:'Provider transaction reference (optional)'"])
    assert.ok(module.includes(value)||html.includes(value),"Missing Mobile Money checkout control: "+value);
  for(const value of ["payment_provider:provider","payment_reference:paymentReference||null","paymentProvider:first.payment_provider","paymentReference:first.payment_reference"])
    assert.ok(html.includes(value),"Sale or receipt does not preserve Mobile Money metadata: "+value);
  assert.ok(html.includes("Choose MTN MoMo or Airtel Money as the payment provider."));
  assert.ok(module.includes('<option value="">— Select provider —</option>')||html.includes("<option value=''>— Select provider —</option>"),"Provider must be explicitly selected to avoid misclassification.");
});

test("POS blocks sale when positive stock has no cached batch ledger",()=>{
  assert.ok(html.includes("if(!rows.length){"));
  assert.ok(html.includes("Number(currentProduct?.stock||0)>0"));
  assert.ok(html.includes("Batch details are not available for this product."));
  assert.ok(html.includes("no stock was changed."));
});

test("customer credit repayment retries preserve provider and transaction reference identity",()=>{
  for(const value of ["pending.payment_provider=provider","pending.reference=null","pending.payment_provider??null","pending.reference??null","reference:pending.reference","p_reference:op.reference","p_provider:pending.payment_provider","Mobile Money provider: MTN or Airtel"])
    assert.ok(html.includes(value),"Missing customer repayment provider identity safeguard: "+value);
});

test("payment summary supports daily, weekly, monthly and selected date ranges",()=>{
  for(const value of ["daily","weekly","monthly","custom","aibosPayFrom","aibosPayTo","aibosPayApply"])
    assert.ok(module.includes(value),"Missing payment summary filter: "+value);
});

test("payment summary groups sale lines into transactions and totals Cash, MoMo and Credit separately",()=>{
  for(const value of ["transaction_id||s.id","payment_method","cash","momo","credit","allTotal","grouped.size","row.total"])
    assert.ok(module.includes(value),"Missing payment-method aggregation: "+value);
});

test("payment summary is isolated from sale posting and sync internals",()=>{
  assert.doesNotMatch(module,/sheriQueue|sheriSyncOutbox|sheriSaveSnapshot|journal_entries|journal_lines/);
});

test("Sell product selection survives rerenders and remains isolated from delegated handlers",()=>{
  assert.ok(html.includes("previouslySelectedProduct"));
  assert.ok(html.includes("window.__aibosPosSelectedProductId=selectedId"));
  assert.ok(html.includes("event.stopPropagation()"));
});

test("payment summary executes against transaction fixtures without double-counting multi-line invoices",()=>{
  const nodes={
    aibosPaymentSummaryTable:{innerHTML:"",textContent:""},
    aibosPayFrom:{value:"2026-12-01"},
    aibosPayTo:{value:"2026-12-31"},
    aibosPayPeriod:{value:"custom",dataset:{bound:"1"}}
  };
  const document={
    readyState:"complete",
    getElementById:id=>nodes[id]||null,
    querySelector:()=>null,
    addEventListener:()=>{}
  };
  const state={
    sales:[
      {id:"c1a",transaction_id:"cash-1",payment_method:"cash",qty:2,price:100,created_at:"2026-12-02T08:00:00Z"},
      {id:"c1b",transaction_id:"cash-1",payment_method:"cash",qty:1,price:50,created_at:"2026-12-02T08:00:00Z"},
      {id:"m1",transaction_id:"momo-1",payment_method:"momo",qty:1,price:300,created_at:"2026-12-03T08:00:00Z"},
      {id:"cr1a",transaction_id:"credit-1",payment_method:"credit",qty:2,price:200,created_at:"2026-12-04T08:00:00Z"},
      {id:"void1",transaction_id:"void-1",payment_method:"cash",qty:1,price:100,voided:true,created_at:"2026-12-05T08:00:00Z"},
      {id:"old-credit",transaction_id:"credit-old",payment_method:"credit",qty:1,price:100,created_at:"2026-11-30T08:00:00Z"}
    ],
    payments:[
      {direction:"receipt",source_type:"sale_invoice",source_id:"credit-1",amount:150}
    ]
  };
  const context={
    document,state,saleCart:[],render:()=>{},money:n=>"RWF "+Number(n).toFixed(2),
    sheriLanguageKey:()=>"en",
    sheriLocalDateKey:d=>d.toISOString().slice(0,10),
    setTimeout:fn=>fn(),console
  };
  new Script(module).runInNewContext(context);
  const html=nodes.aibosPaymentSummaryTable.innerHTML;
  assert.ok(html.includes("<td><b>Cash</b></td><td>1</td><td>RWF 250.00</td>"));
  assert.ok(html.includes("<td><b>MoMo</b></td><td>1</td><td>RWF 300.00</td>"));
  assert.ok(html.includes("<td><b>On credit</b></td><td>1</td><td>RWF 400.00</td>"));
  assert.ok(html.includes("<th>Total sales</th><th>3</th><th>RWF 950.00</th>"));
  assert.ok(html.includes("Outstanding credit: <b>RWF 350.00</b>"));
});
