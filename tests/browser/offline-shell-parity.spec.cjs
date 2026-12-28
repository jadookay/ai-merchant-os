const { test, expect } = require('@playwright/test');

test('cached browser app shell and business modules reopen without internet',async({page,context,browserName})=>{
  await page.goto('http://127.0.0.1:4173/preview-live/index.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.AIBOSX_BROWSER_VAULT);
  const swSupported=await page.evaluate(()=>'serviceWorker' in navigator);
  if(!swSupported)test.skip(true,'Service Workers are not supported in this browser profile');
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{timeout:15000});
  await page.waitForFunction(async()=> (await caches.keys()).includes('shericeri-preview-v14.4-aibos-sync-v108'),{timeout:30000});
  await page.waitForFunction(()=>!!window.__AIBOSX_BROWSER_CACHE_READY,{timeout:15000});
  await page.evaluate(async()=>await window.__AIBOSX_BROWSER_CACHE_READY);
  await context.setOffline(true);
  const cached=await page.evaluate(async()=>{
    const paths=[
      './browser-offline-vault.js','./payroll.js?v=1','./contractors.js?v=1','./pos-payment-summary.js?v=3',
      'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
      'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
      'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js',
      'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.0.269/build/pdf.mjs',
      'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.0.269/build/pdf.worker.min.mjs'
    ];
    const cache=await caches.open('shericeri-preview-v14.4-aibos-sync-v108');
    const results={};
    for(const path of paths){
      try{
        const url=/^https?:/i.test(path)?path:new URL(path,location.href).href;
        const response=await cache.match(url,{ignoreSearch:true});
        if(!response){results[path]={ok:false,error:'Cache entry not found',url};continue}
        results[path]={ok:true,status:response.status,contentType:response.headers.get('content-type')||'',bytes:(await response.clone().text()).length};
      }catch(error){results[path]={ok:false,error:error.message};}
    }
    return results;
  });
  for(const [path,result] of Object.entries(cached)){
    expect(result.ok,path+' should be present in the offline CacheStorage: '+JSON.stringify(result)).toBe(true);
    expect(result.contentType).toMatch(/javascript|ecmascript/i);
    expect(result.bytes).toBeGreaterThan(100);
  }
  if(browserName!=='webkit'){
    await page.reload({waitUntil:'domcontentloaded'});
    await expect(page.locator('#authScreen')).toBeVisible();
    expect(await page.evaluate(()=>!!window.AIBOSX_BROWSER_VAULT)).toBe(true);
  }
  await context.setOffline(false);
});
