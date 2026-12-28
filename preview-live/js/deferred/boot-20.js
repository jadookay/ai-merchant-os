
(function(){
const $=id=>document.getElementById(id);
function addControls(){
 const form=document.querySelector('#sales .card .formgrid');
 if(form&&!$('salePaymentMethod'))form.insertAdjacentHTML('afterend',"<div class='formgrid section'><div><label>Payment method</label><select id='salePaymentMethod'><option value='cash'>Cash</option><option value='momo'>MoMo</option><option value='credit'>On credit</option></select></div><div id='saleMobileMoneyFields' style='display:none'><label>Mobile Money provider</label><select id='salePaymentProvider'><option value=''>— Select provider —</option><option value='mtn_momo'>MTN MoMo</option><option value='airtel_money'>Airtel Money</option></select></div><div id='saleMobileMoneyReferenceField' style='display:none'><label>Provider transaction reference (optional)</label><input id='salePaymentReference' maxlength='160' autocomplete='off'></div><div><label>Receipt note (optional)</label><input id='saleReceiptNote' maxlength='180'></div><div id='saleCreditFields' style='display:none;grid-column:1/-1'><div class='formgrid'><div><label>Customer name</label><input id='saleCreditName'></div><div><label>Customer phone</label><input id='saleCreditPhone' type='tel' placeholder='+250...'></div><div><label>Payment due date</label><input id='saleCreditDue' type='date'></div><div><label>Amount due</label><input id='saleCreditAmount' readonly></div></div></div></div>");
 if($('salePaymentMethod'))$('salePaymentMethod').onchange=()=>{toggleCredit();toggleMobileMoney();};
 const home=$('priorities')?.parentElement;
 if(home&&!$('aibosCreditReminders'))home.insertAdjacentHTML('afterend',"<div class='card section' id='aibosCreditReminders'><h2>Customer credit reminders</h2><div id='aibosCreditReminderList'></div></div>");
 const settings=document.querySelector('#settings .card .formgrid');
 if(settings&&!$('setShopPhone'))settings.insertAdjacentHTML('beforeend',"<div><label>Shop phone number (printed on receipts)</label><input id='setShopPhone' type='tel' placeholder='+250...'></div><div><label>POS receipt paper width</label><select id='setReceiptWidth'><option value='58mm'>58 mm thermal paper</option><option value='80mm'>80 mm thermal paper</option></select></div>");
}
function toggleMobileMoney(){
 const on=$('salePaymentMethod')?.value==='momo';
 if($('saleMobileMoneyFields'))$('saleMobileMoneyFields').style.display=on?'block':'none';
 if($('saleMobileMoneyReferenceField'))$('saleMobileMoneyReferenceField').style.display=on?'block':'none';
 const providerLabel=$('salePaymentProvider')?.previousElementSibling;
 if(providerLabel)providerLabel.textContent=sheriDocumentText('Mobile Money provider','Fournisseur Mobile Money','Umuyoboro wa Mobile Money','Mtoa huduma wa Mobile Money');
 const referenceLabel=$('salePaymentReference')?.previousElementSibling;
 if(referenceLabel)referenceLabel.textContent=sheriDocumentText('Provider transaction reference (optional)','Référence de transaction (facultatif)','Nomero y’ikorwa rya Mobile Money (si ngombwa)','Rejea ya muamala wa Mobile Money (si lazima)');
}
function toggleCredit(){
 const on=$('salePaymentMethod')?.value==='credit';
 if($('saleCreditFields'))$('saleCreditFields').style.display=on?'block':'none';
 toggleMobileMoney();
 if(on&&!$('saleCreditDue').value){const d=new Date();d.setDate(d.getDate()+7);$('saleCreditDue').value=d.toISOString().slice(0,10);}
 updateAmount();
}
function updateAmount(){
 const n=(saleCart||[]).reduce((a,x)=>a+Number(x.qty||0)*Number(x.price||0),0)||(Number($('saleQty')?.value||0)*Number($('salePrice')?.value||0));
 if($('saleCreditAmount'))$('saleCreditAmount').value=n.toFixed(2);
}
const baseRender=render;
render=function(){baseRender();addControls();if($('setShopPhone'))$('setShopPhone').value=state.merchant?.phone||'';if($('setReceiptWidth'))$('setReceiptWidth').value=state.merchant?.receipt_paper_width||'58mm';renderCreditReminders();updateAmount();};
const baseSaveSettings=saveSettings;
saveSettings=async function(){if(state.merchant){state.merchant.phone=$('setShopPhone')?.value.trim()||null;state.merchant.receipt_paper_width=$('setReceiptWidth')?.value||'58mm';}return baseSaveSettings();};
const baseAdd=addSaleToCart;addSaleToCart=function(){const r=baseAdd();setTimeout(updateAmount,0);return r;};
const baseRemove=removeSaleCartItem;removeSaleCartItem=function(i){const r=baseRemove(i);updateAmount();return r;};
const baseClear=clearSaleCart;clearSaleCart=function(){const r=baseClear();updateAmount();return r;};
recordSale=async function(){
 if(!sheriCan('create_sale'))return sheriToast('You do not have permission to record sales.','error');
 const method=$('salePaymentMethod')?.value||'cash',provider=method==='momo'?String($('salePaymentProvider')?.value||''):null,paymentReference=method==='momo'?String($('salePaymentReference')?.value||'').trim():null,custId=$('saleCustomer')?.value||null,items=saleCart.length?saleCart:[{productId:$('saleProduct').value,qty:Number($('saleQty').value),price:Number($('salePrice').value)}],checked=[];
 for(const item of items){const p=product(item.productId);if(p?.deleted)return sheriToast('A product in this sale is inactive.','error');if(!p||!Number.isInteger(item.qty)||item.qty<1||!Number.isFinite(item.price)||item.price<0)return sheriToast('Check product, quantity and price.','error');const used=checked.filter(x=>x.productId===p.id).reduce((n,x)=>n+x.qty,0);if(used+item.qty>p.stock)return sheriToast('Not enough stock for '+p.name+'.','error');checked.push({...item,product:p});}
 if(method==='momo'&&!['mtn_momo','airtel_money'].includes(provider))return sheriToast('Choose MTN MoMo or Airtel Money as the payment provider.','error');
 if(paymentReference&&paymentReference.length>160)return sheriToast('The Mobile Money reference cannot exceed 160 characters.','error');
 const total=checked.reduce((n,x)=>n+x.qty*x.price,0),customer=(state.customers||[]).find(x=>x.id===custId)||null;
 let creditLedger=null;
 if(method==='credit'){
  try{await accEnsureBase();}catch(e){return sheriToast(sheriSafeErrorMessage(e,'The accounting chart is not ready for safe offline credit sales. Reconnect and refresh accounting first.','Le plan comptable n’est pas prêt pour les ventes à crédit hors ligne. Reconnectez-vous et actualisez d’abord la comptabilité.','Konti z’ibaruramari ntiziteguye kugurisha ku nguzanyo udafite internet. Ongera uhuze na internet ubanze uvugurure ibaruramari.','Chati ya hesabu haiko tayari kwa mauzo ya mkopo nje ya mtandao. Unganisha mtandao na uonyeshe upya hesabu kwanza.'),'error');}
  const receivable=accAccountCode('1100'),revenue=accAccountCode('4000');
  if(!receivable?.id||!revenue?.id)return sheriToast(sheriDocumentText('Accounts Receivable or Sales account is missing. Refresh accounting before recording credit.','Le compte Clients ou Ventes est introuvable. Actualisez la comptabilité avant d’enregistrer un crédit.','Konti y’imyenda y’abakiriya cyangwa iy’igurisha ntiboneka. Vugurura ibaruramari mbere yo kwandika umwenda.','Akaunti ya wadaiwa au mauzo haipo. Onyesha upya hesabu kabla ya kurekodi mkopo.'),'error');
  creditLedger={receivable,revenue};
 }
 const customerName=method==='credit'?String($('saleCreditName')?.value||customer?.name||'').trim():(customer?.name||''),customerPhone=method==='credit'?String($('saleCreditPhone')?.value||customer?.phone||'').trim():(customer?.phone||''),dueDate=method==='credit'?String($('saleCreditDue')?.value||''):null;
 if(method==='credit'&&(!customerName||!customerPhone||!dueDate))return sheriToast('Credit sales require customer name, phone number and due date.','error');
 if(method==='credit'&&dueDate<sheriLocalDateKey(new Date()))return sheriToast('Choose a due date that is today or later.','error');
 const transactionId=sheriUuid(),createdAt=sheriNow(),invoice='INV-'+String(state.merchant.shericeri_id||'AIBOS')+'-'+Date.now(),label=method==='momo'?sheriDocumentText('MoMo','MoMo','MoMo','MoMo'):method==='credit'?sheriDocumentText('On credit','À crédit','Ku nguzanyo','Kwa mkopo'):sheriDocumentText('Cash','Espèces','Amafaranga mu ntoki','Pesa taslimu');
 const confirmTitle=method==='momo'?sheriDocumentText('Confirm MoMo sale?','Confirmer la vente par MoMo ?','Emeza igurisha ryishyuwe na MoMo?','Thibitisha mauzo ya MoMo?'):method==='credit'?sheriDocumentText('Confirm sale on credit?','Confirmer la vente à crédit ?','Emeza igurisha ryo ku nguzanyo?','Thibitisha mauzo ya mkopo?'):sheriDocumentText('Confirm cash sale?','Confirmer la vente en espèces ?','Emeza igurisha ryishyuwe mu mafaranga?','Thibitisha mauzo ya pesa taslimu?');
 const confirmLines=[confirmTitle,...checked.map(x=>x.qty+' × '+x.product.name+' — '+sheriDocumentMoney(x.qty*x.price)),sheriDocumentText('Total','Total','Igiteranyo','Jumla')+': '+sheriDocumentMoney(total)];
 if(method==='momo')confirmLines.push(sheriDocumentText('Provider','Fournisseur','Umuyoboro','Mtoa huduma')+': '+(provider==='airtel_money'?'Airtel Money':'MTN MoMo'),...(paymentReference?[sheriDocumentText('Transaction reference','Référence de transaction','Nomero y’ikorwa','Rejea ya muamala')+': '+paymentReference]:[]));
 if(method==='credit')confirmLines.push(sheriDocumentText('Customer','Client','Umukiriya','Mteja')+': '+customerName,sheriDocumentText('Due date','Date d’échéance','Itariki ntarengwa','Tarehe ya mwisho')+': '+sheriDocumentDate(dueDate));
 if(!confirm(confirmLines.join('\n')))return;
 const rows=checked.map(x=>({id:sheriUuid(),merchant_id:state.merchant.id,transaction_id:transactionId,invoice_number:invoice,product_id:x.product.id,product_name_snapshot:x.product.name,customer_id:custId,qty:x.qty,price:x.price,cost:x.product.cost,created_at:createdAt,created_by:session?.user?.id||null,created_by_name:sheriCurrentActor(),payment_method:method,payment_provider:provider,payment_reference:paymentReference||null,credit_due_date:dueDate,customer_name_snapshot:customerName||null,customer_phone_snapshot:customerPhone||null,receipt_note:$('saleReceiptNote')?.value.trim()||null}));
 checked.forEach(x=>{x.product.stock-=x.qty;});state.sales.push(...rows);
 if(creditLedger){
  const entry={id:sheriUuid(),merchant_id:state.merchant.id,entry_date:createdAt.slice(0,10),description:'POS customer credit sale · '+invoice,source_type:'sale_credit_local',source_id:transactionId,created_by:session?.user?.id||null,created_by_name:sheriCurrentActor(),created_at:createdAt};
  const lines=[
   {id:sheriUuid(),merchant_id:state.merchant.id,journal_entry_id:entry.id,account_id:creditLedger.receivable.id,debit:total,credit:0,memo:'Customer accounts receivable'},
   {id:sheriUuid(),merchant_id:state.merchant.id,journal_entry_id:entry.id,account_id:creditLedger.revenue.id,debit:0,credit:total,memo:'POS credit sale revenue'}
  ];
  state.journalEntries.push(entry);state.journalLines.push(...lines);
 }
 window.__lastReceipt={business:state.merchant.name,shopPhone:state.merchant.phone||'',paperWidth:state.merchant.receipt_paper_width||'58mm',cashier:sheriCurrentActor(),invoice,createdAt,total,method:label,paymentProvider:provider,paymentReference,customerName,customerPhone,dueDate,note:$('saleReceiptNote')?.value.trim()||'',items:checked.map(x=>({name:x.product.name,qty:x.qty,price:x.price}))};
 if($('printReceiptBtn'))$('printReceiptBtn').disabled=false;saleCart=[];renderSaleCart();render();sheriToast('Sale captured. Saving securely…','warning');if(confirm('Print this POS receipt now?'))printLastReceipt();
 const stockChecks=[...new Map(checked.map(x=>[x.product.id,x.product])).values()].map(p=>({product_id:p.id,expected_server_stock:Number(p.stock||0)+checked.filter(x=>x.product.id===p.id).reduce((n,x)=>n+x.qty,0),local_stock:Number(p.stock||0),qty:checked.filter(x=>x.product.id===p.id).reduce((n,x)=>n+x.qty,0)}));
 try{await sheriSaveSnapshot();await sheriQueue({type:'sale_cart_upsert',records:rows,stockChecks});if(navigator.onLine)Promise.resolve().then(()=>sheriSyncOutbox()).catch(e=>console.warn('[AIBOS] sale sync',e));}
 catch(e){sheriToast('Sale is visible on this device, but saving or sync needs attention. Check Pending Sync.','error');}
};
printLastReceipt=function(){
 const r=window.__lastReceipt;
 if(!r?.items?.length)return sheriToast(sheriDocumentText('No completed receipt is available yet.','Aucun reçu finalisé n’est disponible.','Nta nyemezabuguzi yuzuye iraboneka.','Hakuna risiti ya mauzo iliyokamilika.'),'warning');
 const width=r.paperWidth==='80mm'?'80mm':'58mm',inner=width==='80mm'?'76mm':'54mm';
 const locale=sheriDocumentLocale(),tr=(en,fr,rw,sw)=>esc(sheriDocumentPdfText(sheriDocumentText(en,fr,rw,sw)));
 const rows=r.items.map(x=>'<tr><td>'+esc(x.name)+'</td><td style="text-align:right">'+x.qty+'</td><td style="text-align:right">'+sheriDocumentMoney(x.price)+'</td><td style="text-align:right">'+sheriDocumentMoney(x.qty*x.price)+'</td></tr>').join('');
 const dt=esc(sheriDocumentReceiptDateTime(r.createdAt)),method=esc(sheriDocumentAutoText(r.method||'Cash'));
 const phoneLine=r.shopPhone?'<p>'+tr('Tel','Tél.','Telefone','Simu')+': '+esc(r.shopPhone)+'</p>':'';
 const customerLine=r.customerName?'<p>'+tr('Customer','Client','Umukiriya','Mteja')+': '+esc(r.customerName)+'</p>':'';
 const customerPhoneLine=r.customerPhone?'<p>'+tr('Phone','Téléphone','Telefone','Simu')+': '+esc(r.customerPhone)+'</p>':'';
 const providerLine=r.paymentProvider?'<p>'+tr('Provider','Fournisseur','Umuyoboro','Mtoa huduma')+': '+(r.paymentProvider==='airtel_money'?'Airtel Money':'MTN MoMo')+'</p>':'';
 const referenceLine=r.paymentReference?'<p>'+tr('Transaction reference','Référence de transaction','Nomero y’ikorwa','Rejea ya muamala')+': '+esc(r.paymentReference)+'</p>':'';
 const isCredit=['On credit','À crédit','Ku nguzanyo','Kwa mkopo'].includes(r.method);
 const creditLines=isCredit?'<p>'+tr('Amount due','Montant dû','Amafaranga asigaye','Kiasi kinachodaiwa')+': '+sheriDocumentMoney(r.total)+'</p><p>'+tr('Due date','Date d’échéance','Itariki ntarengwa','Tarehe ya mwisho')+': '+esc(sheriDocumentDate(r.dueDate))+'</p>':'';
 const noteLine=r.note?'<div class="rule"></div><p>'+tr('Note','Note','Icyitonderwa','Dokezo')+': '+esc(r.note)+'</p>':'';
 const html='<!doctype html><html lang="'+esc(locale)+'"><head><meta charset="utf-8"><title>'+tr('Sales receipt','Reçu de vente','Inyemezabuguzi y’igurisha','Risiti ya mauzo')+'</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>@page{size:'+width+' auto;margin:2mm}*{box-sizing:border-box}html,body{width:'+inner+';margin:0;padding:0;background:#fff;color:#000;font:10px/1.35 Arial}body{padding:1mm}h2,p{text-align:center;margin:3px 0}h2{font-size:14px}table{width:100%;border-collapse:collapse;table-layout:fixed;margin-top:6px}td,th{padding:3px 1px;border-bottom:1px dotted #aaa;font-size:9px;overflow-wrap:anywhere}.total{text-align:right;font-weight:bold;font-size:12px;margin-top:8px}.rule{border-top:1px dashed #000;margin:6px 0}</style></head><body><h2>'+esc(r.business)+'</h2>'+phoneLine+'<p>'+tr('SALES RECEIPT','REÇU DE VENTE','INYEMEZABUGUZI Y’IGURISHA','RISITI YA MAUZO')+'</p><div class="rule"></div><p>'+tr('Receipt','Reçu','Inyemezabuguzi','Risiti')+': '+esc(r.invoice)+'</p><p>'+tr('Date','Date','Itariki','Tarehe')+': '+dt+'</p><p>'+tr('Cashier','Caissier','Uwakiriye ubwishyu','Mpokeaji')+': '+esc(r.cashier||'—')+'</p><p>'+tr('Payment','Paiement','Uburyo bwo kwishyura','Malipo')+': '+method+'</p>'+providerLine+referenceLine+customerLine+customerPhoneLine+'<div class="rule"></div><table><tr><th>'+tr('Item','Article','Igicuruzwa','Bidhaa')+'</th><th>'+tr('Qty','Qté','Umubare','Idadi')+'</th><th>'+tr('Price','Prix','Igiciro','Bei')+'</th><th>'+tr('Total','Total','Igiteranyo','Jumla')+'</th></tr>'+rows+'</table><div class="total">'+tr('TOTAL','TOTAL','IGITERANYO','JUMLA')+': '+sheriDocumentMoney(r.total)+'</div>'+creditLines+noteLine+'<div class="rule"></div><p><b>'+tr('Thank you for doing business with us! Please come back!','Merci pour votre confiance. À bientôt !','Murakoze gukorana natwe. Muzongere mutugane!','Asante kwa kufanya biashara nasi. Karibu tena!')+'</b></p></body></html>';
 sheriOpenDocumentViewer(new Blob([html],{type:'text/html'}),'receipt-'+String(r.invoice||'sale')+'.html');
};
printSaleTransaction=function(transactionId){
 const rows=state.sales.filter(x=>(x.transaction_id||x.id)===transactionId);
 if(!rows.length)return sheriToast('Sale receipt not found.','warning');
 const first=rows[0],total=rows.reduce((n,x)=>n+Number(x.qty||0)*Number(x.price||0),0);
 const previous=window.__lastReceipt;
 window.__lastReceipt={business:state.merchant?.name||'Business',shopPhone:state.merchant?.phone||'',paperWidth:state.merchant?.receipt_paper_width||'58mm',cashier:sheriRecordActor(first),invoice:first.invoice_number||transactionId,createdAt:first.created_at,total,method:first.payment_method==='credit'?'On credit':first.payment_method==='momo'?'MoMo':'Cash',paymentProvider:first.payment_provider||null,paymentReference:first.payment_reference||null,customerName:first.customer_name_snapshot||'',customerPhone:first.customer_phone_snapshot||'',dueDate:first.credit_due_date||'',note:first.receipt_note||'',items:rows.map(x=>({name:x.product_name_snapshot||product(x.product_id)?.name||'Product',qty:x.qty,price:x.price}))};
 printLastReceipt();window.__lastReceipt=previous;
};
const baseVoidSale=voidSale;
voidSale=async function(id){
 const row=(state.sales||[]).find(x=>x.id===id);const tx=row?.transaction_id||row?.id;
 const receipts=(state.payments||[]).filter(p=>p.direction==='receipt'&&p.source_type==='sale_invoice'&&p.source_id===tx&&Number(p.amount||0)>0);
 if(receipts.length)return sheriToast('This credit invoice has customer payments recorded. Refund or reverse those receipts before voiding the sale.','error');
 return baseVoidSale(id);
};
function creditRows(){
 const map=new Map();
 for(const s of state.sales||[]){if(s.voided||s.voided_at||s.payment_method!=='credit'||!s.transaction_id)continue;let g=map.get(s.transaction_id);if(!g){g={id:s.transaction_id,invoice:s.invoice_number||s.transaction_id,name:s.customer_name_snapshot||'Customer',phone:s.customer_phone_snapshot||'',due:s.credit_due_date||'',total:0};map.set(s.transaction_id,g);}g.total+=Number(s.qty||0)*Number(s.price||0);}
 return [...map.values()].map(g=>{g.paid=(state.payments||[]).filter(p=>p.direction==='receipt'&&p.source_type==='sale_invoice'&&p.source_id===g.id).reduce((n,p)=>n+Number(p.amount||0),0);g.balance=Math.max(0,g.total-g.paid);return g;}).filter(g=>g.balance>0.005);
}
function renderCreditReminders(){
 const host=$('aibosCreditReminderList');if(!host||!state.merchant)return;
 if(!(state.merchant.user_id===session?.user?.id||sheriCan('manage_finance'))){host.innerHTML='Owner and authorized finance managers only.';return;}
 const rows=creditRows(),today=sheriLocalDateKey(new Date());
 host.innerHTML=rows.length?'<div class="sub">'+rows.length+' outstanding customer account(s)</div><div style="overflow-x:auto"><table class="table"><tr><th>Customer</th><th>Phone</th><th>Invoice</th><th>Balance</th><th>Due</th><th>Action</th></tr>'+rows.map(x=>'<tr><td>'+esc(x.name)+'</td><td>'+esc(x.phone||'—')+'</td><td>'+esc(x.invoice)+'</td><td>'+money(x.balance)+'</td><td>'+(x.due&&x.due<today?'OVERDUE · ':'')+esc(x.due||'—')+'</td><td>'+(x.phone?'<a href="tel:'+esc(x.phone)+'">Call</a> ':'')+'<button class="btn small" onclick="aibosCollectCredit(&quot;'+esc(x.id)+'&quot;)">Record payment</button></td></tr>').join('')+'</table></div>':'<div class="sub">No outstanding customer credit balances.</div>';
}
window.aibosCollectCredit=async function(id){
 const x=creditRows().find(v=>v.id===id);if(!x)return sheriToast('This balance is already settled.','warning');
 const raw=prompt(sheriDocumentText('Outstanding:','Solde restant :','Umwenda usigaye:','Salio linalobaki:')+' '+money(x.balance)+'\\n'+sheriDocumentText('Amount received:','Montant reçu :','Amafaranga yakiriwe:','Kiasi kilichopokelewa:'));if(raw===null)return;const amount=Number(raw);
 if(!Number.isFinite(amount)||amount<=0||amount>x.balance+0.005)return sheriToast(sheriDocumentText('Enter a valid amount not greater than the outstanding balance.','Saisissez un montant valide ne dépassant pas le solde restant.','Andika amafaranga atarenze umwenda usigaye.','Weka kiasi halali kisichozidi salio linalobaki.'),'error');
 const method=String(prompt(sheriDocumentText('Payment method: cash or momo','Mode de paiement : espèces ou MoMo','Uburyo bwo kwishyura: amafaranga cyangwa MoMo','Njia ya malipo: pesa taslimu au MoMo'),'cash')||'').trim().toLowerCase();if(!['cash','momo'].includes(method))return sheriToast(sheriDocumentText('Payment method must be cash or momo.','Le mode de paiement doit être espèces ou MoMo.','Uburyo bwo kwishyura bugomba kuba amafaranga cyangwa MoMo.','Njia ya malipo lazima iwe pesa taslimu au MoMo.'),'error');
 let provider=null,reference=null;
 if(method==='momo'){
  const choice=prompt(sheriDocumentText('Mobile Money provider: MTN or Airtel','Fournisseur Mobile Money : MTN ou Airtel','Umuyoboro wa Mobile Money: MTN cyangwa Airtel','Mtoa huduma wa Mobile Money: MTN au Airtel'),'MTN');
  if(choice===null)return;
  const normalized=String(choice).trim().toLowerCase();
  provider=['mtn','mtn_momo'].includes(normalized)?'mtn_momo':['airtel','airtel_money'].includes(normalized)?'airtel_money':null;
  if(!provider)return sheriToast(sheriDocumentText('Choose MTN or Airtel as the provider.','Choisissez MTN ou Airtel comme fournisseur.','Hitamo MTN cyangwa Airtel nk’umuyoboro.','Chagua MTN au Airtel kama mtoa huduma.'),'error');
  const enteredReference=prompt(sheriDocumentText('Provider transaction reference (optional)','Référence de transaction (facultatif)','Nomero y’ikorwa (si ngombwa)','Rejea ya muamala (si lazima)'),'');
  if(enteredReference===null)return;
  reference=String(enteredReference).trim()||null;
  if(reference&&reference.length>160)return sheriToast(sheriDocumentText('The Mobile Money reference cannot exceed 160 characters.','La référence Mobile Money ne peut pas dépasser 160 caractères.','Nomero ya Mobile Money ntishobora kurenga inyuguti 160.','Rejea ya Mobile Money haiwezi kuzidi herufi 160.'),'error');
 }
 try{
  const merchantId=state.merchant.id,pendingKey='pending_customer_receipt:'+merchantId+':'+id;
  let pending=await sheriGet('meta',pendingKey);
  if(pending&&(Number(pending.amount)!==amount||pending.method!==method))throw new Error(sheriDocumentText('A previous receipt attempt is still awaiting sync. Retry it with the same amount and method first.','Un reçu précédent attend encore sa synchronisation. Réessayez d’abord avec le même montant et le même mode.','Inyemezabwishyu ibanza iracyategereje koherezwa. Banza wongere ugerageze ukoresheje amafaranga n’uburyo bimwe.','Risiti ya awali bado inasubiri kusawazishwa. Ijaribu tena kwa kiasi na njia ile ile kwanza.'));
  if(pending&&pending.payment_provider===undefined){pending.payment_provider=provider;pending.reference=null;reference=null;await sheriPut('meta',pendingKey,pending);}
  if(pending&&((pending.payment_provider??null)!==provider||(pending.reference??null)!==reference))throw new Error(sheriDocumentText('A previous receipt attempt is still awaiting sync. Retry it with the same provider and reference.','Un reçu précédent attend encore sa synchronisation. Réessayez avec le même fournisseur et la même référence.','Inyemezabwishyu ibanza iracyategereje koherezwa. Ongera ugerageze ukoresheje umuyoboro na nomero bimwe.','Risiti ya awali bado inasubiri kusawazishwa. Ijaribu tena kwa mtoa huduma na rejea ile ile.'));
  if(!pending){
   pending={key:pendingKey,merchant_id:merchantId,transaction_id:id,amount,method,payment_provider:provider,reference,payment_id:sheriUuid(),payment_date:sheriLocalDateKey(new Date()),created_at:sheriNow()};
   await sheriPut('meta',pendingKey,pending);
  }
  // Persist the receipt and its balanced local journal before queuing server replay.
  await accEnsureBase();
  const cash=accAccountCode(method==='momo'?'1020':'1000'),ar=accAccountCode('1100');
  if(!cash?.id||!ar?.id)throw new Error(sheriDocumentText('Cash, MoMo or Accounts Receivable account is missing.','Le compte espèces, MoMo ou créances clients est introuvable.','Konti y’amafaranga, MoMo cyangwa imyenda y’abakiriya ntiboneka.','Akaunti ya pesa taslimu, MoMo au inayopaswa kupokea haipo.'));
  pending.journal_entry_id=pending.journal_entry_id||sheriUuid();
  pending.debit_line_id=pending.debit_line_id||sheriUuid();
  pending.credit_line_id=pending.credit_line_id||sheriUuid();
  pending.local_saved=true;
  await sheriPut('meta',pendingKey,pending);
  let payment=(state.payments||[]).find(p=>p.id===pending.payment_id);
  if(!payment){
   payment={id:pending.payment_id,merchant_id:merchantId,created_by:session?.user?.id||null,created_by_name:sheriCurrentActor(),direction:'receipt',source_type:'sale_invoice',source_id:id,account_id:cash.id,amount:pending.amount,payment_date:pending.payment_date,reference:pending.reference,notes:'Customer credit repayment',payment_provider:pending.payment_provider,created_at:pending.created_at};
   state.payments.push(payment);
  }
  await sheriPut('payments',payment.id,{merchant_id:merchantId,record:{...payment}});
  let entry=(state.journalEntries||[]).find(e=>e.id===pending.journal_entry_id);
  if(!entry){
   entry={id:pending.journal_entry_id,merchant_id:merchantId,entry_date:pending.payment_date,description:'Customer credit repayment · '+x.invoice,source_type:'sale_receipt',source_id:pending.payment_id,created_by:session?.user?.id||null,created_by_name:sheriCurrentActor(),created_at:pending.created_at};
   state.journalEntries.push(entry);
  }
  await sheriPut('journalEntries',entry.id,{merchant_id:merchantId,record:{...entry}});
  const journalLines=[
   {id:pending.debit_line_id,merchant_id:merchantId,journal_entry_id:entry.id,account_id:cash.id,debit:pending.amount,credit:0,memo:method==='momo'?'Customer repayment received by MoMo':'Customer repayment received in cash',created_by_name:sheriCurrentActor()},
   {id:pending.credit_line_id,merchant_id:merchantId,journal_entry_id:entry.id,account_id:ar.id,debit:0,credit:pending.amount,memo:'Reduce customer accounts receivable',created_by_name:sheriCurrentActor()}
  ];
  for(const line of journalLines){
   const ix=(state.journalLines||[]).findIndex(v=>v.id===line.id);
   if(ix>=0)state.journalLines[ix]=line;else state.journalLines.push(line);
   await sheriPut('journalLines',line.id,{merchant_id:merchantId,record:{...line}});
  }
  const queued=(await sheriGetAll('outbox')).some(v=>v.op?.type==='customer_credit_receipt'&&v.op.payment_id===pending.payment_id);
  if(!queued)await sheriQueue({type:'customer_credit_receipt',payment_id:pending.payment_id,merchant_id:merchantId,transaction_id:id,amount:pending.amount,method:pending.method,payment_date:pending.payment_date,reference:pending.reference,p_provider:pending.payment_provider,pending_key:pendingKey,notes:'Customer credit repayment'});
  try{await accAudit('create','payment',pending.payment_id,{amount:pending.amount,method,provider,source_type:'sale_invoice',source_id:id,reference,offline_capable:true});}catch(auditError){console.warn('[Customer receipt] audit queue failed',auditError);}
  render();
  const status=navigator.onLine?sheriDocumentText('Payment saved; synchronization is pending.','Paiement enregistré ; synchronisation en attente.','Ubwishyu bwabitswe; koherezwa birategerejwe.','Malipo yamehifadhiwa; usawazishaji unasubiri.'):sheriDocumentText('Payment saved on this device. It will sync when internet returns.','Paiement enregistré sur cet appareil. Il sera synchronisé au retour d’Internet.','Ubwishyu bwabitswe kuri iki gikoresho. Buzoherezwa internet igarutse.','Malipo yamehifadhiwa kwenye kifaa hiki. Yatasawazishwa mtandao utakaporudi.');
  sheriToast(status,'success');
 }catch(e){console.warn('[Customer receipt]',e);sheriToast(sheriSafeErrorMessage(e,'The payment could not be saved safely. No reminder was cleared.','Le paiement n’a pas pu être enregistré en toute sécurité. Aucun rappel n’a été supprimé.','Ubwishyu ntibwabitswe neza. Nta kwibutsa kwakuweho.','Malipo hayakuweza kuhifadhiwa kwa usalama. Hakuna kikumbusho kilichoondolewa.'),'error');}
};
document.addEventListener('input',e=>{if(['saleQty','salePrice'].includes(e.target?.id))updateAmount();});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addControls);else addControls();
})();
