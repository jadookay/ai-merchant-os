import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const app = readFileSync(new URL('../../preview-live/index.html', import.meta.url), 'utf8');
function section(startMarker, endMarker) {
  const start = app.indexOf(startMarker);
  const end = app.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, 'Missing active export source: ' + startMarker);
  return app.slice(start, end);
}
const downloadSource = section('function downloadBlob(blob,filename,previewHtml){', 'function sheriInventoryExportHeaders(){');
const inventoryHeadersSource = section('function sheriInventoryExportHeaders(){', 'function exportCSV(){');
const csvSource = section('function exportCSV(){', 'async function exportExcel(){');
const excelSource = section('async function exportExcel(){', 'function exportWord(){');
const wordSource = section('function exportWord(){', 'async function exportPDF(){');
const statementSource = section('async function exportStatement(id,title,kind){', 'function accCashFlowForPeriod(');
const invoicePdfSource = section('async function accInvoicePdf(id){', 'async function accReceiptPdf(id){');
const receiptPdfSource = section('async function accReceiptPdf(id){', 'async function accBillPdf(id){');
const billPdfSource = section('async function accBillPdf(id){', 'function accUniqueTaxRates(');
const receiptSource = section('printLastReceipt=function(){', 'printSaleTransaction=function(');

async function receiptHtml(paperWidth) {
  let html = '';
  const receiptWindow = { closed:false, document:{write(value){html=value;},close(){}}, focus(){}, print(){} };
  const window = {
    __lastReceipt:{
      business:'AIBOSX Demo Merchant',shopPhone:'+250780000000',paperWidth,
      cashier:'Simulation Cashier',invoice:'INV-RENDER-001',
      createdAt:'2026-12-14T08:30:00Z',total:1250,method:'MoMo',
      paymentProvider:'airtel_money',paymentReference:'AIRTEL-RENDER-001',
      customerName:'Demo Customer',customerPhone:'+250780000001',
      dueDate:'',note:'Rendered output fixture',
      items:[{name:'Rice',qty:2,price:625}]
    },
    open(){return receiptWindow;}
  };
  const esc = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const render = new Function(
    'window','sheriToast','sheriDocumentLocale','sheriDocumentText',
    'sheriDocumentPdfText','sheriDocumentMoney','sheriDocumentReceiptDateTime',
    'sheriDocumentAutoText','esc','setTimeout',
    'let printLastReceipt; let openedBlob=null; const sheriOpenDocumentViewer=(blob)=>{openedBlob=blob;return true};\n'+receiptSource+'\nreturn ()=>{printLastReceipt();return openedBlob};'
  );
  const receiptBlob=render(
    window,()=>{},()=>'en-US',(en)=>en,value=>String(value),
    value=>'RWF '+Number(value).toFixed(2),()=>'14 Dec 2026, 10:30',
    value=>value,esc,()=>0
  )();
  html=await receiptBlob.text();
  return html;
}

test('real statement PDF, Word and Excel exports produce readable files', async () => {
  const browser = await chromium.launch({headless:true});
  const context = await browser.newContext({acceptDownloads:true});
  const page = await context.newPage();
  try {
    await page.setContent('<!doctype html><html><body><div id="statement"><div class="row"><span>Revenue</span><b>1250</b></div><div class="row"><span>Net profit</span><b>450</b></div></div></body></html>');
    await page.addScriptTag({url:'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'});
    await page.addScriptTag({url:'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js'});
    await page.addScriptTag({url:'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js'});
    await page.addScriptTag({content:`
      window.state={merchant:{name:'AIBOSX Demo Merchant',currency:'RWF'}};
      window.sheriReportStart='2026-12-01';window.sheriReportEnd='2026-12-14';
      window.sheriDocumentAutoText=value=>String(value);\n      window.sheriDocumentLocale=()=> 'en';
      window.sheriDocumentDate=value=>String(value||'—');
      window.esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      window.sheriEnsureXlsx=async()=>{};
      window.sheriDocumentShell=html=>String(html);
      window.sheriLocalizedErrorMessage=(error,fallback)=>fallback;
      window.sheriEnsurePdf=async()=>{};
      window.sheriDocumentShell=html=>String(html);
      window.sheriLocalizedErrorMessage=(error,fallback)=>fallback;
      window.__openedDocument=null;
      window.sheriOpenDocumentViewer=(blob,filename,previewHtml)=>{window.__openedDocument={blob,filename,previewHtml};return true;};
      ${downloadSource}
      ${statementSource}
    `});
    async function exportFile(kind,extension){
      await page.evaluate(kind=>exportStatement('statement','Profit and Loss',kind),kind);
      const result=await page.evaluate(async()=>{
        const item=window.__openedDocument;if(!item)throw new Error('In-app document viewer did not receive an export');
        const bytes=new Uint8Array(await item.blob.arrayBuffer());let binary='';
        for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
        return {filename:item.filename,base64:btoa(binary)};
      });
      assert.ok(result.filename.endsWith(extension));
      return Buffer.from(result.base64,'base64');
    }
    const pdf=await exportFile('pdf','.pdf');
    assert.equal(pdf.subarray(0,5).toString('ascii'),'%PDF-');
    assert.ok(pdf.toString('latin1').includes('AIBOSX Demo Merchant'));
    assert.ok(pdf.toString('latin1').includes('Profit and Loss'));

    const word=await exportFile('doc','.doc');
    const wordText=word.toString('utf8');
    assert.ok(wordText.includes('<html lang="en">'));
    assert.ok(wordText.includes('AIBOSX Demo Merchant'));
    assert.ok(wordText.includes('Revenue'));

    const excel=await exportFile('xlsx','.xlsx');
    const workbookInfo=await page.evaluate(base64=>{
      const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
      const workbook=XLSX.read(bytes,{type:'array'});
      const name=workbook.SheetNames[0];
      return {name,rows:XLSX.utils.sheet_to_json(workbook.Sheets[name],{header:1})};
    },excel.toString('base64'));
    assert.ok(workbookInfo.name);
    assert.ok(JSON.stringify(workbookInfo.rows).includes('AIBOSX Demo Merchant'));
    assert.ok(JSON.stringify(workbookInfo.rows).includes('Revenue'));
    assert.ok(JSON.stringify(workbookInfo.rows).includes('Net profit'));
  } finally {
    await context.close();
    await browser.close();
  }
});

test('invoice, payment receipt and supplier bill PDF generators produce real files', async () => {
  const browser = await chromium.launch({headless:true});
  const context = await browser.newContext({acceptDownloads:true});
  const page = await context.newPage();
  try {
    await page.setContent('<!doctype html><html><body></body></html>');
    await page.addScriptTag({url:'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js'});
    await page.addScriptTag({url:'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js'});
    await page.addScriptTag({content:`
      window.state={
        merchant:{name:'AIBOSX Demo Merchant'},
        invoices:[{id:'invoice-1',invoice_number:'INV-TEST-001',customer_id:'customer-1',issue_date:'2026-12-01',due_date:'2026-12-30',items:[{description:'Rice',qty:2,unit_price:500}],subtotal:1000,tax_amount:0,total:1000}],
        payments:[{id:'payment-1',payment_date:'2026-12-14',amount:250,direction:'receipt',reference:'AIRTEL-RECEIPT-001'}],
        bills:[{id:'bill-1',bill_number:'BILL-TEST-001',supplier_id:'supplier-1',bill_type:'inventory',issue_date:'2026-12-01',due_date:'2026-12-30',items:[{description:'Rice',qty:2,unit_cost:300,discount:0}],subtotal:600,tax_amount:0,total:600,notes:'Demo bill'}]
      };
      window.sheriEnsurePdf=async()=>{};
      window.sheriDocumentShell=html=>String(html);
      window.sheriLocalizedErrorMessage=(error,fallback)=>fallback;
      window.__openedDocument=null;
      window.sheriOpenDocumentViewer=(blob,filename,previewHtml)=>{window.__openedDocument={blob,filename,previewHtml};return true;};
      window.sheriDocumentLocale=()=> 'en';
      window.sheriDocumentAutoText=value=>String(value);
      window.sheriDocumentText=(en)=>String(en);
      window.sheriDocumentPdfText=value=>String(value);
      window.sheriDocumentDate=value=>String(value||'—');
      window.sheriDocumentMoney=value=>'RWF '+Number(value||0).toFixed(2);
      window.accCustomer=()=>({name:'Demo Customer'});
      window.accSupplier=()=>({name:'Demo Supplier'});
      window.accBillPaid=()=>150;
      window.accBillStatus=()=> 'Partially paid';
      ${downloadSource}
      ${invoicePdfSource}
      ${receiptPdfSource}
      ${billPdfSource}
    `});
    async function downloadPdf(which,expectedText){
      await page.evaluate(async which=>{
        if(which==='invoice')await accInvoicePdf('invoice-1');
        if(which==='receipt')await accReceiptPdf('payment-1');
        if(which==='bill')await accBillPdf('bill-1');
      },which);
      const result=await page.evaluate(async()=>{
        const item=window.__openedDocument;if(!item)throw new Error('In-app document viewer did not receive PDF');
        const bytes=new Uint8Array(await item.blob.arrayBuffer());let binary='';
        for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
        return {filename:item.filename,base64:btoa(binary)};
      });
      assert.ok(result.filename.endsWith('.pdf'));
      const file=Buffer.from(result.base64,'base64');
      assert.equal(file.subarray(0,5).toString('ascii'),'%PDF-');
      assert.ok(file.length>1000);
      assert.ok(file.toString('latin1').includes(expectedText),'PDF does not contain '+expectedText);
    }
    await downloadPdf('invoice','INV-TEST-001');
    await downloadPdf('receipt','AIRTEL-RECEIPT-001');
    await downloadPdf('bill','BILL-TEST-001');
  } finally {
    await context.close();
    await browser.close();
  }
});

test('inventory CSV and Word exports produce readable files', async () => {
  const browser = await chromium.launch({headless:true});
  const context = await browser.newContext({acceptDownloads:true});
  const page = await context.newPage();
  try {
    await page.setContent('<!doctype html><html><body></body></html>');
    await page.addScriptTag({url:'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'});
    await page.addScriptTag({content:`
      window.state={merchant:{name:'AIBOSX Demo Merchant'}};
      window.sheriDocumentAutoText=value=>String(value);
      window.sheriDocumentLocale=()=> 'en';
      window.sheriEnsureXlsx=async()=>{};
      window.sheriDocumentShell=html=>String(html);
      window.sheriLocalizedErrorMessage=(error,fallback)=>fallback;
      window.__openedDocument=null;
      window.sheriOpenDocumentViewer=(blob,filename,previewHtml)=>{window.__openedDocument={blob,filename,previewHtml};return true;};
      window.exportRows=()=>[['Rice','Food',500,650,10,2,'RICE-001','2027-01-01']];
      window.esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      ${downloadSource}
      ${inventoryHeadersSource}
      ${csvSource}
      ${excelSource}
      ${wordSource}
    `});
    await page.evaluate(()=>exportCSV());
    const csv=await page.evaluate(async()=>await window.__openedDocument.blob.text());
    assert.ok(csv.includes('Rice'));
    assert.ok(csv.includes('RICE-001'));

    await page.evaluate(()=>exportExcel());
    const excelBase64=await page.evaluate(async()=>{
      const bytes=new Uint8Array(await window.__openedDocument.blob.arrayBuffer());let binary='';
      for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
      return btoa(binary);
    });
    const excelBytes=Buffer.from(excelBase64,'base64');
    const inventoryWorkbook=await page.evaluate(base64=>{
      const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
      const workbook=XLSX.read(bytes,{type:'array'});
      const name=workbook.SheetNames[0];
      return {name,rows:XLSX.utils.sheet_to_json(workbook.Sheets[name],{header:1})};
    },excelBytes.toString('base64'));
    assert.ok(inventoryWorkbook.name);
    assert.ok(JSON.stringify(inventoryWorkbook.rows).includes('Rice'));
    assert.ok(JSON.stringify(inventoryWorkbook.rows).includes('RICE-001'));

    await page.evaluate(()=>exportWord());
    const word=await page.evaluate(async()=>await window.__openedDocument.blob.text());
    assert.ok(word.includes('xmlns:w="urn:schemas-microsoft-com:office:word"'));
    assert.ok(word.includes('AIBOSX Demo Merchant'));
    assert.ok(word.includes('Rice'));
  } finally {
    await context.close();
    await browser.close();
  }
});

test('58 mm and 80 mm POS receipts render provider and reference details into print PDFs', async () => {
  const browser = await chromium.launch({headless:true});
  try {
    for (const width of ['58mm','80mm']) {
      const html=await receiptHtml(width);
      assert.ok(html.includes('@page{size:'+width+' auto;margin:2mm}'));
      assert.ok(html.includes('Airtel Money'));
      assert.ok(html.includes('AIRTEL-RENDER-001'));
      const page=await browser.newPage();
      await page.setContent(html);
      const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true});
      assert.equal(pdf.subarray(0,5).toString('ascii'),'%PDF-');
      assert.ok(pdf.length>1000,'Thermal receipt print PDF is unexpectedly small');
      await page.close();
    }
  } finally {
    await browser.close();
  }
});
