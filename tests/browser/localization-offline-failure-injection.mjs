import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const VERSION = '14.5.0-rc.6';
const LOCALE_CODES = ['rw','fr','sw'];
const inventory = JSON.parse(await readFile(resolve(ROOT,'locales/source-inventory.v14.5.0-rc.6.json'),'utf8'));
const realManifest = JSON.parse(await readFile(resolve(ROOT,'locales/manifest.v14.5.0-rc.6.json'),'utf8'));
const realPacks = Object.fromEntries(await Promise.all(LOCALE_CODES.map(async code => [
  code, JSON.parse(await readFile(resolve(ROOT,'locales/'+code+'.v14.5.0-rc.6.json'),'utf8'))
])));

const approvedManifest = {
  ...realManifest, status:'approved', complete:true,
  requiredLocales:LOCALE_CODES, requiredKeyCount:inventory.keys.length
};
const approvedPacks = Object.fromEntries(LOCALE_CODES.map(code => [code, {
  ...realPacks[code], status:'approved', complete:true,
  humanReview:{status:'approved',reviewer:'CI fixture only',reviewedAt:'2026-12-13'},
  voiceReview:{status:'approved',reviewer:'CI fixture only',reviewedAt:'2026-12-13'}
}]));

const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const server = createServer(async (req,res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    const file = resolve(ROOT,'.'+pathname);
    if (file !== ROOT && !file.startsWith(ROOT+sep)) { res.writeHead(403);res.end('Forbidden');return; }
    const body = await readFile(file);
    res.writeHead(200,{'content-type':mime[extname(file)]||'application/octet-stream','cache-control':'no-store'});
    res.end(body);
  } catch (_) { res.writeHead(404);res.end('Not found'); }
});
await new Promise(resolveListen => server.listen(4173,'127.0.0.1',resolveListen));
const baseURL='http://127.0.0.1:4173';

async function newPage(browser, initScript) {
  const context=await browser.newContext({serviceWorkers:'block'});
  const page=await context.newPage();
  await page.route('https://cdn.jsdelivr.net/**',route=>route.abort());
  await page.route('https://unpkg.com/**',route=>route.abort());
  if(initScript) await page.addInitScript(initScript);
  return {context,page};
}
async function waitForRuntime(page) {
  await page.waitForFunction(()=>!!window.AIBOS_I18N?.getLocaleStatus,{timeout:20000});
}
function installApprovedFixtures(page, overrides={}) {
  const manifestHandler=route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(approvedManifest)});
  page.route('**/locales/manifest.v14.5.0-rc.6.json',manifestHandler);
  for(const code of LOCALE_CODES) {
    page.route('**/locales/'+code+'.v14.5.0-rc.6.json',route=>{
      const pack=overrides[code]||approvedPacks[code];
      const status=pack.__httpStatus||200;
      if(status!==200)return route.fulfill({status,contentType:'application/json',body:'{"error":"fixture failure"}'});
      const value={...pack};delete value.__httpStatus;
      return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(value)});
    });
  }
  return manifestHandler;
}
async function assertEnglishOnly(page, reasonFragment) {
  await page.waitForFunction(fragment=>{
    const api=window.AIBOS_I18N;if(!api)return false;
    const status=api.getLocaleStatus();
    return api.getSupportedLanguages().length===1 &&
      api.getSupportedLanguages()[0]==='en' &&
      ['rw','fr','sw'].every(code=>!status[code]?.complete) &&
      ['rw','fr','sw'].some(code=>String(status[code]?.reason||'').includes(fragment));
  },reasonFragment,{timeout:20000});
  const state=await page.evaluate(()=>({supported:window.AIBOS_I18N.getSupportedLanguages(),status:window.AIBOS_I18N.getLocaleStatus(),lang:document.documentElement.lang}));
  assert.deepEqual(state.supported,['en']);
  assert.notEqual(state.lang,'fr');assert.notEqual(state.lang,'rw');assert.notEqual(state.lang,'sw');
  return state;
}
async function closePage(pair){await pair.context.close();}

const browser=await chromium.launch({headless:true});
const results=[];
try {
  // Actual RC6 manifest: draft/incomplete packs must remain disabled.
  {
    const pair=await newPage(browser);
    await pair.page.goto(baseURL+'/preview-live/index.html',{waitUntil:'domcontentloaded'});
    await waitForRuntime(pair.page);
    await assertEnglishOnly(pair.page,'release gates are still pending');
    results.push('PASS: actual draft manifest fails closed to English only');
    await closePage(pair);
  }

  // Test-only approved fixture: the three user-reviewed packs are fetched, validated and committed.
  {
    const pair=await newPage(browser);
    installApprovedFixtures(pair.page);
    await pair.page.goto(baseURL+'/preview-live/index.html',{waitUntil:'domcontentloaded'});
    await waitForRuntime(pair.page);
    await pair.page.waitForFunction(()=>window.AIBOS_I18N?.getSupportedLanguages?.().length===4,{timeout:20000});
    const state=await pair.page.evaluate(()=>({supported:window.AIBOS_I18N.getSupportedLanguages(),status:window.AIBOS_I18N.getLocaleStatus()}));
    assert.deepEqual(new Set(state.supported),new Set(['en','rw','fr','sw']));
    assert.ok(['rw','fr','sw'].every(code=>state.status[code].complete));
    results.push('PASS: validated complete fixture bundle activates as one locale set');
    // Break the online manifest request and verify the cached approved bundle is reused.
    await pair.page.route('**/locales/manifest.v14.5.0-rc.6.json',route=>route.abort());
    await pair.page.reload({waitUntil:'domcontentloaded'});
    await waitForRuntime(pair.page);
    await pair.page.waitForFunction(()=>window.AIBOS_I18N?.getSupportedLanguages?.().length===4,{timeout:20000});
    const cached=await pair.page.evaluate(()=>window.AIBOS_I18N.getLocaleStatus());
    assert.ok(['rw','fr','sw'].every(code=>cached[code].source==='validated-atomic-offline-cache'));
    results.push('PASS: manifest/network failure reuses the previously validated IndexedDB bundle');
    await closePage(pair);
  }

  // A partial network download must not write or activate any of the three approved packs.
  {
    const pair=await newPage(browser);
    installApprovedFixtures(pair.page,{rw:{...approvedPacks.rw,__httpStatus:503}});
    await pair.page.goto(baseURL+'/preview-live/index.html',{waitUntil:'domcontentloaded'});
    await waitForRuntime(pair.page);
    await assertEnglishOnly(pair.page,'No complete, approved and compatible');
    const active=await pair.page.evaluate(()=>new Promise(resolve=>{
      const req=indexedDB.open('aibos_locale_cache_v1',1);
      req.onsuccess=()=>{const db=req.result,tx=db.transaction(['meta'],'readonly'),get=tx.objectStore('meta').get('active-manifest');get.onsuccess=()=>{resolve(!!get.result);db.close();};get.onerror=()=>{resolve(false);db.close();};};
      req.onerror=()=>resolve(false);
    }));
    assert.equal(active,false,'partial download must not create an active manifest');
    results.push('PASS: interrupted pack download leaves no active manifest and English remains active');
    await closePage(pair);
  }

  // Missing translation key is rejected before the IndexedDB write.
  {
    const pair=await newPage(browser);
    const broken={...approvedPacks.fr,translations:{...approvedPacks.fr.translations}};
    delete broken.translations[Object.keys(broken.translations)[0]];
    installApprovedFixtures(pair.page,{fr:broken});
    await pair.page.goto(baseURL+'/preview-live/index.html',{waitUntil:'domcontentloaded'});
    await waitForRuntime(pair.page);
    await assertEnglishOnly(pair.page,'No complete, approved and compatible');
    results.push('PASS: incomplete/corrupt locale pack is rejected before activation');
    await closePage(pair);
  }

  // If durable IndexedDB storage is unavailable, the online packs cannot be activated.
  {
    const pair=await newPage(browser,()=>Object.defineProperty(window,'indexedDB',{value:undefined,configurable:true}));
    installApprovedFixtures(pair.page);
    await pair.page.goto(baseURL+'/preview-live/index.html',{waitUntil:'domcontentloaded'});
    await waitForRuntime(pair.page);
    await assertEnglishOnly(pair.page,'No complete, approved and compatible');
    results.push('PASS: missing IndexedDB storage fails closed without partial language activation');
    await closePage(pair);
  }
  // Draft packs are selectable only with an explicit review query on the isolated preview host.
  {
    const pair=await newPage(browser);
    const reviewURL=baseURL+'/preview-live/index.html?aibos_locale_review=1';
    await pair.page.goto(reviewURL,{waitUntil:'domcontentloaded'});
    await waitForRuntime(pair.page);
    await pair.page.waitForFunction(()=>window.AIBOS_I18N?.getSupportedLanguages?.().length===4,{timeout:20000});
    const state=await pair.page.evaluate(()=>({
      supported:window.AIBOS_I18N.getSupportedLanguages(),
      status:window.AIBOS_I18N.getLocaleStatus(),
      banner:document.getElementById('aibosLocaleReviewNotice')?.textContent||'',
      options:[...document.querySelectorAll('#aibosLanguageSelect option')].map(x=>({value:x.value,disabled:x.disabled}))
    }));
    assert.deepEqual(new Set(state.supported),new Set(['en','rw','fr','sw']));
    assert.ok(['rw','fr','sw'].every(code=>state.status[code].complete===false&&state.status[code].reviewAvailable===true));
    assert.ok(state.status.sw.complete===false&&state.status.sw.reviewAvailable===true);
    assert.ok(state.banner.includes('PREVIEW REVIEW ONLY'));
    assert.ok(state.options.filter(option=>['en','rw','fr','sw'].includes(option.value)).every(option=>!option.disabled));
    assert.equal(state.options.find(option=>option.value==='sw')?.disabled,false);
    for(const locale of ['rw','fr','sw','en']){
      await pair.page.selectOption('#aibosLanguageSelect',locale);
      await pair.page.waitForFunction(code=>document.documentElement.lang===code,locale,{timeout:10000});
    }
    results.push('PASS: isolated-preview review mode exposes English, French, Kinyarwanda and Kiswahili');
    await pair.page.route('**/locales/manifest.v14.5.0-rc.6.json',route=>route.abort());
    await pair.page.reload({waitUntil:'domcontentloaded'});
    await pair.page.waitForFunction(()=>window.AIBOS_I18N.getSupportedLanguages().length===4,{timeout:20000});
    const cached=await pair.page.evaluate(()=>window.AIBOS_I18N.getLocaleStatus());
    assert.ok(['rw','fr','sw'].every(code=>cached[code].reviewAvailable===true&&cached[code].source==='isolated-preview-draft-review'));
    results.push('PASS: isolated-preview draft review bundle remains available from atomic offline cache');
    await closePage(pair);
  }

} finally {
  await browser.close();
  await new Promise(resolveClose=>server.close(resolveClose));
}
for(const result of results) console.log(result);
console.log('Browser localization failure-injection scenarios passed:',results.length);
