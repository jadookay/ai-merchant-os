import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source=readFileSync(new URL('../preview-live/credit-payment-workflow.js',import.meta.url),'utf8');

function harness({online=true,failFirst=false}={}) {
  const elements=new Map();
  class Element {
    constructor(id=''){this.id=id;this.value='';this.textContent='';this.innerHTML='';this.hidden=false;this.disabled=false;this.max='';this.options=[{value:'cash',textContent:''},{value:'momo',textContent:''}];this.style={};this.dataset={};this.listeners={};this.classList={values:new Set(),add(v){this.values.add(v)},remove(v){this.values.delete(v)},contains(v){return this.values.has(v)}};}
    setAttribute(){}
    focus(){}
    addEventListener(name,fn){this.listeners[name]=fn;}
    appendChild(child){if(child.id)elements.set(child.id,child);}
    set innerHTML(value){this._html=value;for(const m of String(value).matchAll(/id="([^"]+)"/g)){if(!elements.has(m[1]))elements.set(m[1],new Element(m[1]));}}
    get innerHTML(){return this._html||'';}
  }
  const document={
    readyState:'complete',
    getElementById:id=>elements.get(id)||null,
    createElement:()=>new Element(),
    head:{appendChild(){}},
    body:{appendChild(el){if(el.id)elements.set(el.id,el);}},
    addEventListener(){}
  };
  const pending=new Map(),rpcCalls=[],toasts=[];
  const state={
    merchant:{id:'merchant-1',user_id:'owner-1'},
    sales:[{transaction_id:'invoice-1',invoice_number:'INV-1',payment_method:'credit',qty:5,price:100,customer_name_snapshot:'Demo customer'}],
    payments:[{id:'prior',direction:'receipt',source_type:'sale_invoice',source_id:'invoice-1',amount:100}]
  };
  let nextId=0,fail=failFirst;
  const ctx={
    window:{sheriDocumentText:en=>en},
    document,state,session:{user:{id:'owner-1'}},
    navigator:{onLine:online},
    console:{warn(){}},
    MutationObserver:class{observe(){}},
    sheriCan:()=>false,sheriToast:(...x)=>toasts.push(x),
    money:n=>'RWF '+Number(n).toFixed(2),
    sheriLocalDateKey:()=>'2026-12-14',
    sheriGet:async(_table,key)=>pending.get(key)||null,
    sheriPut:async(_table,key,value)=>pending.set(key,value),
    sheriDelete:async(_table,key)=>pending.delete(key),
    sheriUuid:()=> 'payment-'+(++nextId),
    sheriNow:()=>'2026-12-14T08:00:00.000Z',
    sheriLoadAccountingSnapshot:async()=>true,
    loadAll:async()=>true,render:()=>{},
    sheriSafeErrorMessage:e=>e.message,
    sb:{
      from(table){let filters={};return {select(){return this},eq(key,value){filters[key]=value;return this},maybeSingle:async()=>({data:table==='payments'?state.payments.find(p=>Object.entries(filters).every(([k,v])=>p[k]===v))||null:null,error:null})};},
      rpc:async(_name,args)=>{
      rpcCalls.push(args);
      if(fail){fail=false;return {data:null,error:{message:'simulated lost response'}};}
      if(!state.payments.some(p=>p.id===args.p_payment_id)){
        state.payments.push({id:args.p_payment_id,merchant_id:args.p_merchant_id,direction:'receipt',source_type:'sale_invoice',source_id:args.p_transaction_id,amount:args.p_amount,method:args.p_method,payment_date:args.p_payment_date,reference:args.p_reference});
      }
      const alreadyPaid=state.payments.filter(p=>p.source_id===args.p_transaction_id&&p.direction==='receipt').reduce((n,p)=>n+Number(p.amount||0),0);return {data:{ok:true,payment_id:args.p_payment_id,outstanding:500-alreadyPaid-Number(args.p_amount)},error:null};
    }}
  };
  runInNewContext(source,ctx);
  const el=id=>elements.get(id);
  return {ctx,state,pending,rpcCalls,toasts,el,open:()=>ctx.window.aibosCollectCredit('invoice-1'),submit:()=>el('aibosCreditSubmit').onclick()};
}

test('partial repayment records exact amount and recomputes remaining customer balance',async()=>{
  const h=harness();
  h.open();
  assert.equal(h.el('aibosCreditAmount').value,'400.00');
  h.el('aibosCreditAmount').value='150';
  h.el('aibosCreditMethod').value='momo';
  h.el('aibosCreditProvider').value='airtel_money';
  h.el('aibosCreditReference').value='AIR-REF-001';
  await h.submit();
  assert.equal(h.rpcCalls.length,1);
  assert.equal(h.rpcCalls[0].p_amount,150);
  assert.equal(h.rpcCalls[0].p_method,'momo');
  assert.equal(h.rpcCalls[0].p_notes,'Customer credit repayment · Airtel Money');
  assert.equal(h.state.payments.reduce((n,p)=>n+(p.source_id==='invoice-1'?Number(p.amount):0),0),250);
  h.open();
  assert.equal(h.el('aibosCreditAmount').value,'250.00');
  h.el('aibosCreditAmount').value='250';
  h.el('aibosCreditMethod').value='cash';
  await h.submit();
  assert.equal(h.rpcCalls.length,2);
  assert.equal(h.rpcCalls[1].p_amount,250);
  assert.equal(h.state.payments.reduce((n,p)=>n+(p.source_id==='invoice-1'?Number(p.amount):0),0),500);

});

test('overpayment and offline attempts do not call the accounting receipt RPC',async()=>{
  const h=harness();
  h.open();
  h.el('aibosCreditAmount').value='400.01';
  await h.submit();
  assert.equal(h.rpcCalls.length,0);
  assert.match(h.el('aibosCreditPaymentError').textContent,/no greater than the outstanding balance/i);
  const offline=harness({online:false});
  offline.open();
  offline.el('aibosCreditAmount').value='50';
  await offline.submit();
  assert.equal(offline.rpcCalls.length,0);
  assert.match(offline.el('aibosCreditPaymentError').textContent,/Connect to the internet/i);
  assert.equal(offline.state.payments.length,1);
});

test('lost response retains one payment identity and retry reuses it without double posting',async()=>{
  const h=harness({failFirst:true});
  h.open();
  h.el('aibosCreditAmount').value='125';
  h.el('aibosCreditMethod').value='cash';
  await h.submit();
  assert.equal(h.rpcCalls.length,1);
  assert.equal(h.pending.size,1);
  const paymentId=h.rpcCalls[0].p_payment_id;
  h.open();
  h.el('aibosCreditAmount').value='125';
  h.el('aibosCreditMethod').value='cash';
  await h.submit();
  assert.equal(h.rpcCalls.length,2);
  assert.equal(h.rpcCalls[1].p_payment_id,paymentId);
  assert.equal(h.state.payments.filter(p=>p.id===paymentId).length,1);
  assert.equal(h.pending.size,0);
});
