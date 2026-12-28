
/* PDF.js is optional. Never load it during authentication/app bootstrap.
   It is fetched only when the user imports a PDF. */
window.ensurePdfJs=async function(){
  if(window.pdfjsLib?.getDocument)return window.pdfjsLib;
  const mod=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.0.269/build/pdf.mjs');
  mod.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.0.269/build/pdf.worker.min.mjs';
  window.pdfjsLib=mod;
  return mod;
};
