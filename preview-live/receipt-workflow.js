/* AIBOSX in-app POS receipt workflow.
 * A completed sale is immutable here: opening, printing, saving or closing
 * this receipt never creates or posts another transaction.
 */
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[ch]);
  const t = (en,fr,rw,sw) => {
    try {
      const source = typeof window.sheriDocumentText === 'function'
        ? window.sheriDocumentText(en,fr,rw,sw) : en;
      return esc(typeof window.sheriDocumentPdfText === 'function'
        ? window.sheriDocumentPdfText(source) : source);
    } catch (_) { return esc(en); }
  };
  const money = value => {
    try { return window.sheriDocumentMoney(Number(value) || 0); }
    catch (_) { return String(value == null ? '' : value); }
  };
  const dateTime = value => {
    try { return window.sheriDocumentReceiptDateTime(value); }
    catch (_) { return String(value || ''); }
  };
  const dateOnly = value => {
    try { return window.sheriDocumentDate(value); }
    catch (_) { return String(value || ''); }
  };

  function ensureReceiptStyles(){
    if($('aibosReceiptWorkflowStyles')) return;
    const style=document.createElement('style');
    style.id='aibosReceiptWorkflowStyles';
    style.textContent=`
#aibosReceiptModal{position:fixed;inset:0;z-index:20000;background:rgba(2,6,23,.76);display:none;align-items:center;justify-content:center;padding:12px;box-sizing:border-box}
#aibosReceiptModal.open{display:flex}
#aibosReceiptDialog{display:flex;flex-direction:column;width:min(560px,100%);max-height:min(94dvh,900px);background:#fff;color:#111827;border:1px solid #d4af37;border-radius:16px;box-shadow:0 24px 70px #0006;overflow:hidden}
#aibosReceiptHeader{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 16px;background:#010080;color:#f7eb5b}
#aibosReceiptHeader h2{font-size:17px;margin:0}
#aibosReceiptHeader button{border:1px solid #f7eb5b;background:transparent;color:#f7eb5b;border-radius:8px;padding:7px 11px;font-weight:700}
#aibosReceiptScroll{overflow:auto;overscroll-behavior:contain;padding:14px;background:#f3f4f6}
#aibosReceiptPaper{width:min(100%,80mm);margin:0 auto;background:#fff;color:#111;padding:5mm;box-sizing:border-box;font:12px/1.4 Arial,sans-serif;box-shadow:0 1px 5px #0002;overflow-wrap:anywhere}
#aibosReceiptPaper h3,#aibosReceiptPaper .receipt-center{text-align:center;margin:3px 0}
#aibosReceiptPaper h3{font-size:16px}
#aibosReceiptPaper .receipt-rule{border-top:1px dashed #777;margin:8px 0}
#aibosReceiptPaper table{width:100%;border-collapse:collapse;table-layout:fixed;margin-top:8px}
#aibosReceiptPaper th,#aibosReceiptPaper td{padding:5px 2px;border-bottom:1px dotted #aaa;font-size:11px;overflow-wrap:anywhere}
#aibosReceiptPaper th{text-align:left}
#aibosReceiptPaper td:nth-child(n+2),#aibosReceiptPaper th:nth-child(n+2){text-align:right}
#aibosReceiptPaper .receipt-total{text-align:right;font-size:14px;font-weight:800;margin-top:10px}
#aibosReceiptPaper .receipt-small{text-align:center;font-size:10px}
#aibosReceiptActions{display:flex;flex-wrap:wrap;gap:8px;padding:12px 14px;border-top:1px solid #e5e7eb;background:#fff}
#aibosReceiptActions button{flex:1 1 42%;min-height:44px;border:0;border-radius:9px;padding:10px 12px;font-weight:700;font-size:13px;cursor:pointer}
#aibosReceiptPrint{background:#010080;color:#f7eb5b}
#aibosReceiptSave{background:#f7eb5b;color:#010080;border:1px solid #010080!important}
#aibosReceiptCancel{background:#e5e7eb;color:#111827}
#aibosReceiptDashboard{background:#fff;color:#010080;border:1px solid #010080!important}
#aibosReceiptHint{flex:1 1 100%;font-size:11px;color:#6b7280;text-align:center}
@media(max-width:420px){#aibosReceiptModal{padding:5px}#aibosReceiptDialog{max-height:96dvh;border-radius:12px}#aibosReceiptScroll{padding:8px}#aibosReceiptPaper{padding:4mm}}
@media print{
  @page{size:80mm auto;margin:0}
  html,body{background:#fff!important;margin:0!important;padding:0!important;height:auto!important;min-height:0!important;overflow:visible!important}
  body>*:not(#aibosReceiptModal){display:none!important}
  body *{visibility:hidden!important}
  #aibosReceiptModal,#aibosReceiptModal *{visibility:visible!important}
  #aibosReceiptModal{display:block!important;position:static!important;inset:auto!important;padding:0!important;margin:0!important;background:#fff!important}
  #aibosReceiptDialog{display:block!important;width:auto!important;max-width:none!important;max-height:none!important;border:0!important;border-radius:0!important;box-shadow:none!important;overflow:visible!important}
  #aibosReceiptHeader,#aibosReceiptActions{display:none!important}
  #aibosReceiptScroll{overflow:visible!important;padding:0!important;background:#fff!important}
  #aibosReceiptPaper{width:var(--aibos-receipt-width,80mm)!important;max-width:none!important;margin:0 auto!important;padding:2mm!important;box-shadow:none!important;font-size:10px!important;break-inside:avoid!important;page-break-inside:avoid!important}
  #aibosReceiptPaper th,#aibosReceiptPaper td{font-size:9px!important;padding:2px 1px!important}#aibosReceiptPaper table,#aibosReceiptPaper tr{break-inside:avoid!important;page-break-inside:avoid!important}
}
`;
    document.head.appendChild(style);
  }

  function ensureReceiptModal(){
    if($('aibosReceiptModal')) return;
    ensureReceiptStyles();
    const modal=document.createElement('div');
    modal.id='aibosReceiptModal';
    modal.setAttribute('role','dialog');
    modal.setAttribute('aria-modal','true');
    modal.setAttribute('aria-labelledby','aibosReceiptTitle');
    modal.innerHTML=`
      <div id="aibosReceiptDialog">
        <div id="aibosReceiptHeader">
          <h2 id="aibosReceiptTitle">Sale completed · Receipt</h2>
          <button type="button" id="aibosReceiptClose" aria-label="Close receipt">Close ✕</button>
        </div>
        <div id="aibosReceiptScroll"><article id="aibosReceiptPaper"></article></div>
        <div id="aibosReceiptActions">
          <button type="button" id="aibosReceiptPrint">Print receipt</button>
          <button type="button" id="aibosReceiptSave">Save as PDF</button>
          <button type="button" id="aibosReceiptCancel">Cancel</button>
          <button type="button" id="aibosReceiptDashboard">Back to dashboard</button>
          <div id="aibosReceiptHint">Your sale is already recorded. Printing or closing this receipt will not create another sale. For PDF, choose “Save as PDF” in the print destination.</div>
        </div>
      </div>`;
    document.body.appendChild(modal);
    $('aibosReceiptTitle').textContent=t('Sale completed · Receipt','Vente terminée · Reçu','Igurisha rirangiye · Inyemezabuguzi','Mauzo yamekamilika · Risiti');
    $('aibosReceiptClose').textContent=t('Close','Fermer','Funga','Funga');
    $('aibosReceiptPrint').textContent=t('Print receipt','Imprimer le reçu','Capisha inyemezabuguzi','Chapisha risiti');
    $('aibosReceiptSave').textContent=t('Save as PDF','Enregistrer en PDF','Bika nka PDF','Hifadhi kama PDF');
    $('aibosReceiptCancel').textContent=t('Cancel','Annuler','Hagarika','Ghairi');
    $('aibosReceiptDashboard').textContent=t('Back to dashboard','Retour au tableau de bord','Subira ku rubuga rw’ibanze','Rudi kwenye dashibodi');
    $('aibosReceiptHint').textContent=t('Your sale is already recorded. Printing or closing this receipt will not create another sale. For PDF, choose “Save as PDF” in the print destination.','Votre vente est déjà enregistrée. Imprimer ou fermer ce reçu ne créera pas une autre vente. Pour le PDF, choisissez « Enregistrer en PDF » comme destination.','Igurisha ryawe ryamaze kwandikwa. Gucapa cyangwa gufunga iyi nyemezabuguzi ntibizongera kwandika irindi gurisha. Kuri PDF, hitamo “Bika nka PDF” aho ucapishiriza.','Mauzo yako tayari yamerekodiwa. Kuchapisha au kufunga risiti hii hakutarekodi mauzo mengine. Kwa PDF, chagua “Hifadhi kama PDF” kama mahali pa kuhifadhi.');
    $('aibosReceiptClose').addEventListener('click',closeReceipt);
    $('aibosReceiptCancel').addEventListener('click',closeReceipt);
    $('aibosReceiptDashboard').addEventListener('click',()=>{
      closeReceipt();
      if(typeof window.show==='function')window.show('dashboard');
    });
    $('aibosReceiptPrint').addEventListener('click',()=>printReceipt('print'));
    $('aibosReceiptSave').addEventListener('click',()=>printReceipt('pdf'));
    modal.addEventListener('click',event=>{if(event.target===modal)closeReceipt();});
    document.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&modal.classList.contains('open'))closeReceipt();
    });
  }

  function buildReceipt(r){
    const rows=(r.items||[]).map(item=>`
      <tr><td>${esc(item.name||'')}</td><td>${esc(item.qty)}</td><td>${esc(money(item.price))}</td><td>${esc(money(Number(item.qty||0)*Number(item.price||0)))}</td></tr>
    `).join('');
    const label=(en,fr,rw,sw)=>t(en,fr,rw,sw);
    const address=r.businessAddress?'<p class="receipt-center">'+label('Address','Adresse','Aderesi','Anwani')+': '+esc(r.businessAddress)+'</p>':'';
    const logo='<div class="receipt-center"><img src="assets/aibosx-logo.webp" alt="AIBOSX" style="width:110px;height:54px;object-fit:contain"></div>';
    const phone=r.shopPhone?`<p class="receipt-center">${label('Tel','Tél.','Telefone','Simu')}: ${esc(r.shopPhone)}</p>`:'';
    const customer=r.customerName?`<p>${label('Customer','Client','Umukiriya','Mteja')}: ${esc(r.customerName)}</p>`:'';
    const customerPhone=r.customerPhone?`<p>${label('Phone','Téléphone','Telefone','Simu')}: ${esc(r.customerPhone)}</p>`:'';
    const provider=r.paymentProvider?`<p>${label('Provider','Fournisseur','Umuyoboro','Mtoa huduma')}: ${r.paymentProvider==='airtel_money'?'Airtel Money':'MTN MoMo'}</p>`:'';
    const reference=r.paymentReference?`<p>${label('Transaction reference','Référence de transaction','Nomero y’ikorwa','Rejea ya muamala')}: ${esc(r.paymentReference)}</p>`:'';
    const credit=['On credit','À crédit','Ku nguzanyo','Kwa mkopo'].includes(r.method);
    const creditInfo=credit?`<p>${label('Amount due','Montant dû','Amafaranga asigaye','Kiasi kinachodaiwa')}: ${esc(money(r.total))}</p><p>${label('Due date','Date d’échéance','Itariki ntarengwa','Tarehe ya mwisho')}: ${esc(dateOnly(r.dueDate))}</p>`:'';
    const note=r.note?`<div class="receipt-rule"></div><p>${label('Note','Note','Icyitonderwa','Dokezo')}: ${esc(r.note)}</p>`:'';
    return `
      ${logo}<h3>${esc(r.business||'AIBOSX')}</h3>${address}${phone}
      <p class="receipt-center"><b>${label('SALES RECEIPT','REÇU DE VENTE','INYEMEZABUGUZI Y’IGURISHA','RISITI YA MAUZO')}</b></p>
      <div class="receipt-rule"></div>
      <p>${label('Receipt','Reçu','Inyemezabuguzi','Risiti')}: ${esc(r.invoice||'—')}</p>
      <p>${label('Date','Date','Itariki','Tarehe')}: ${esc(dateTime(r.createdAt))}</p>
      <p>${label('Cashier','Caissier','Uwakiriye ubwishyu','Mpokeaji')}: ${esc(r.cashier||'—')}</p>
      <p>${label('Payment','Paiement','Uburyo bwo kwishyura','Malipo')}: ${esc(typeof window.sheriDocumentAutoText==='function'?window.sheriDocumentAutoText(r.method||'Cash'):(r.method||'Cash'))}</p>
      ${provider}${reference}${customer}${customerPhone}
      <div class="receipt-rule"></div>
      <table><thead><tr><th>${label('Item','Article','Igicuruzwa','Bidhaa')}</th><th>${label('Qty','Qté','Umubare','Idadi')}</th><th>${label('Price','Prix','Igiciro','Bei')}</th><th>${label('Total','Total','Igiteranyo','Jumla')}</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="receipt-total">${label('TOTAL','TOTAL','IGITERANYO','JUMLA')}: ${esc(money(r.total))}</div>
      ${creditInfo}${note}
      <div class="receipt-rule"></div>
      <p class="receipt-center"><b>${label('Thank you for doing business with us! Please come back!','Merci pour votre confiance. À bientôt !','Murakoze gukorana natwe. Muzongere mutugane!','Asante kwa kufanya biashara nasi. Karibu tena!')}</b></p>
      <p class="receipt-small">${esc(r.invoice||'')}</p>`;
  }

  let activeReceipt=null;
  function openReceipt(receipt){
    if(!receipt||!Array.isArray(receipt.items)||!receipt.items.length){
      if(typeof window.sheriToast==='function')window.sheriToast(t('No completed receipt is available yet.','Aucun reçu finalisé n’est disponible.','Nta nyemezabuguzi yuzuye iraboneka.','Hakuna risiti ya mauzo iliyokamilika.'),'warning');
      return;
    }
    activeReceipt=JSON.parse(JSON.stringify(receipt));
    ensureReceiptModal();
    const paper=$('aibosReceiptPaper');
    paper.innerHTML=buildReceipt(activeReceipt);
    const width=activeReceipt.paperWidth==='80mm'?'80mm':'58mm';
    paper.style.setProperty('--aibos-receipt-width',width);
    paper.style.width=width;
    paper.style.maxWidth='100%';
    $('aibosReceiptModal').classList.add('open');
    document.body.style.overflow='hidden';
    $('aibosReceiptPrint').focus();
  }
  function closeReceipt(){
    const modal=$('aibosReceiptModal');
    if(modal)modal.classList.remove('open');
    document.body.style.overflow='';
    activeReceipt=null;
  }
  function printReceipt(mode){
    if(!activeReceipt)return;
    const hint=$('aibosReceiptHint');
    if(hint)hint.textContent=mode==='pdf'
      ?t('In the print dialog, choose “Save as PDF” as the destination, then save the file.','Dans la boîte de dialogue d’impression, choisissez « Enregistrer en PDF » comme destination, puis enregistrez le fichier.','Mu idirishya ryo gucapa, hitamo “Bika nka PDF” aho bijya, hanyuma ubike dosiye.','Katika dirisha la kuchapisha, chagua “Hifadhi kama PDF” kisha uhifadhi faili.')
      :t('Choose your available printer in the print dialog.','Choisissez votre imprimante dans la boîte de dialogue d’impression.','Hitamo imashini yo gucapa muri iri dirishya.','Chagua kichapishi chako kwenye dirisha la kuchapisha.');
    try{
      if(window.AIBOSXNativePrint&&typeof window.AIBOSXNativePrint.printReceipt==='function'){
        window.AIBOSXNativePrint.printReceipt(mode,activeReceipt.paperWidth||'58mm',buildReceipt(activeReceipt));
        return;
      }
      window.focus();
      window.print();
    }
    catch(error){
      if(typeof window.sheriToast==='function')window.sheriToast('Printing is not available in this browser. The receipt remains open and the sale is safe.','warning');
    }
  }
  window.addEventListener('afterprint',()=>{
    if($('aibosReceiptModal')?.classList.contains('open')){
      const hint=$('aibosReceiptHint');
      if(hint)hint.textContent=t('Print dialog closed. Your sale is still recorded. You can print again, save as PDF, cancel, or return to the dashboard.','La boîte d’impression est fermée. Votre vente reste enregistrée. Vous pouvez réimprimer, enregistrer en PDF, annuler ou revenir au tableau de bord.','Idirishya ryo gucapa rifunze. Igurisha ryawe riracyanditse. Ushobora kongera gucapa, kubika nka PDF, guhagarika cyangwa gusubira ku rubuga rw’ibanze.','Dirisha la kuchapisha limefungwa. Mauzo yako bado yamerekodiwa. Unaweza kuchapisha tena, kuhifadhi kama PDF, kughairi au kurudi kwenye dashibodi.');
    }
  });
  window.printLastReceipt=function(){openReceipt(window.__lastReceipt);};
  window.__AIBOSX_RECEIPT_WORKFLOW_VERSION='1.0.0';
})();
