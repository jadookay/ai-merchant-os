const { test, expect } = require('@playwright/test');

test('browser without BarcodeDetector uses the cached ZXing scanner fallback',async({page})=>{
  await page.addInitScript(()=>{
    try{Object.defineProperty(window,'BarcodeDetector',{configurable:true,value:undefined})}catch(_){}
    try{Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>({getTracks:()=>[]})}})}catch(_){}
  });
  await page.goto('http://127.0.0.1:4173/preview-live/index.html',{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>{
    window.__AIBOSX_ZXING_TEST={started:false,stopped:false};
    window.ZXing={BrowserMultiFormatReader:class{
      async decodeFromVideoDevice(deviceId,video,callback){
        window.__AIBOSX_ZXING_TEST.started=true;
        window.__AIBOSX_ZXING_TEST.videoTag=video?.tagName||null;
        return {stop(){window.__AIBOSX_ZXING_TEST.stopped=true}};
      }
    }};
  });
  await page.evaluate(()=>startBarcodeScan());
  await expect.poll(()=>page.evaluate(()=>window.__AIBOSX_ZXING_TEST.started)).toBe(true);
  const result=await page.evaluate(()=>{
    const status=document.getElementById('barcodeStatus')?.textContent||'';
    stopBarcodeScan();
    return {status,overlay:document.getElementById('barcodeScanOverlay')?.style.display,stopped:window.__AIBOSX_ZXING_TEST.stopped};
  });
  expect(result.status).toContain('Point your camera at the barcode');
  expect(result.overlay).toBe('none');
  expect(result.stopped).toBe(true);
});
