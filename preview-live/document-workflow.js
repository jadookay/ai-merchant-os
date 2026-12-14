/* In-app Android file saving for bills, statements, reports and backups. */
(function(){
 'use strict';
 const native=()=>/Android/i.test(navigator.userAgent||'')&&window.AIBOSXNativeFiles&&typeof window.AIBOSXNativeFiles.saveFile==='function';
 const mimeFor=name=>{const ext=String(name||'').split('.').pop().toLowerCase();return ({pdf:'application/pdf',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',xls:'application/vnd.ms-excel',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',csv:'text/csv',json:'application/json',txt:'text/plain'})[ext]||'application/octet-stream'};
 const original=window.downloadBlob;
 window.downloadBlob=function(blob,filename){
  if(!native())return original.call(this,blob,filename);
  if(!(blob instanceof Blob)||blob.size>18*1024*1024){if(typeof sheriToast==='function')sheriToast('This file is too large to save from the app.','error');return;}
  const reader=new FileReader();
  reader.onload=()=>{try{const data=String(reader.result||'').split(',')[1]||'';window.AIBOSXNativeFiles.saveFile(String(filename||'AIBOSX-export'),blob.type||mimeFor(filename),data);if(typeof sheriToast==='function')sheriToast('Choose where to save your file.','success')}catch(e){console.error('[AIBOSX file save]',e);if(typeof sheriToast==='function')sheriToast('Could not open the in-app save dialog.','error')}};
  reader.onerror=()=>{if(typeof sheriToast==='function')sheriToast('Could not prepare the file for saving.','error')};
  reader.readAsDataURL(blob);
 };
 window.exportData=function(){
  const name='ai-merchant-os-backup-'+new Date().toISOString().slice(0,10)+'.json';
  window.downloadBlob(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),name);
 };
 function patchPdf(){
  const C=window.jspdf?.jsPDF;if(!C?.prototype||C.prototype.__aibosNativeSave)return;
  const originalSave=C.prototype.save;
  C.prototype.save=function(filename){try{const blob=this.output('blob');window.downloadBlob(blob,filename||'AIBOSX-report.pdf');return this}catch(e){console.warn('[AIBOSX PDF save]',e);return originalSave.call(this,filename)}};
  C.prototype.__aibosNativeSave=true;
 }
 function patchXlsx(){
  const x=window.XLSX;if(!x?.writeFile||!x.write||x.__aibosNativeSave)return;
  const originalWriteFile=x.writeFile;
  x.writeFile=function(book,filename,options){
   if(!native())return originalWriteFile.call(this,book,filename,options);
   const ext=String(filename||'export.xlsx').split('.').pop().toLowerCase(),bookType=ext==='xls'?'xls':'xlsx',data=x.write(book,{...(options||{}),bookType,type:'array'});
   const mime=bookType==='xls'?mimeFor('file.xls'):mimeFor('file.xlsx');
   window.downloadBlob(new Blob([data],{type:mime}),filename||'AIBOSX-export.xlsx');
  };
  x.__aibosNativeSave=true;
 }
 const oldPdf=window.sheriEnsurePdf;
 if(typeof oldPdf==='function'&&!oldPdf.__aibosNativeSave){const wrapped=async function(...args){const result=await oldPdf.apply(this,args);patchPdf();return result};wrapped.__aibosNativeSave=true;window.sheriEnsurePdf=wrapped;}
 const oldXlsx=window.sheriEnsureXlsx;
 if(typeof oldXlsx==='function'&&!oldXlsx.__aibosNativeSave){const wrapped=async function(...args){const result=await oldXlsx.apply(this,args);patchXlsx();return result};wrapped.__aibosNativeSave=true;window.sheriEnsureXlsx=wrapped;}
 patchPdf();patchXlsx();
})();
