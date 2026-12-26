/* Shericeri V14.4 — inheritance-safe offline application shell + sync wake-up worker */
const CACHE_NAME='shericeri-preview-v14.4-aibos-sync-v108';
const APP='./index.html';
const APP_URL=new URL(APP,self.registration.scope).href;
const BRAND_LOGO='./assets/aibosx-logo.webp';
const BRAND_LOGO_URL=new URL(BRAND_LOGO,self.registration.scope).href;
const BRAND_SLOGAN='./assets/boss-your-business.svg';
const BRAND_SLOGAN_URL=new URL(BRAND_SLOGAN,self.registration.scope).href;
const RELEASE='V14.4.108';
const ZXING_FALLBACK_URL='https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js';
const CORE_ASSETS=[
  './browser-offline-vault.js',
  './payroll.js?v=1',
  './contractors.js?v=1',
  './pos-payment-summary.js?v=3'
];
const EXPORT_RUNTIME_ASSETS=[
  'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
  'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
  'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js',
  'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.0.269/build/pdf.mjs',
  'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.0.269/build/pdf.worker.min.mjs'
];

async function patchAppResponse(response){
  if(!response||!response.ok)return response;
  try{
    let html=await response.text();
    html=html.replace(
      "if(/^rw/i.test(queuedLang) && !navigator.onLine && !window.SHERICERI_VOICE_BRIDGE?.capabilities?.tts){setSheriStatus('Kinyarwanda offline voice is not installed on this device.');sheriDiagSet('TTS','Kinyarwanda native bridge NOT INSTALLED');return;}",
      "if(/^rw/i.test(queuedLang) && !navigator.onLine){const localTtsReady=!!(window.SHERICERI_VOICE_BRIDGE?.capabilities?.tts || window.SHERICERI_VOICE_BRIDGE?.isReady&&await window.SHERICERI_VOICE_BRIDGE.isReady(queuedLang));if(!localTtsReady){setSheriStatus('Kinyarwanda offline voice is not installed on this device.');sheriDiagSet('TTS','Kinyarwanda native bridge NOT INSTALLED');return;}}"
    );
    html=html.replace(
      "const audio=new Audio(`data:${body.mime_type||'audio/wav'};base64,${body.audio_base64}`);audio.preload='auto';await new Promise((resolve,reject)=>{audio.onended=resolve;audio.onerror=()=>reject(new Error('Kinyarwanda TTS audio playback failed'));audio.play().catch(reject)});finish('online-kinya-tts');return true;",
      "const bin=atob(body.audio_base64);const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);const blob=new Blob([bytes],{type:body.mime_type||'audio/wav'});const objectUrl=URL.createObjectURL(blob);const audio=new Audio();audio.preload='auto';audio.src=objectUrl;try{await new Promise((resolve,reject)=>{audio.onended=resolve;audio.onerror=()=>reject(new Error(`Kinyarwanda TTS audio playback failed (${audio.error?.code||'MEDIA_ERR_UNKNOWN'})`));audio.play().catch(reject)});}finally{audio.onended=null;audio.onerror=null;audio.pause();audio.removeAttribute('src');audio.load();URL.revokeObjectURL(objectUrl);}finish('online-kinya-tts');return true;"
    );
    html=html.replace(
      "if(window.SHERICERI_VOICE_BRIDGE?.speak){sheriDiagSet('Kinyarwanda TTS fallback','LOCAL NATIVE BRIDGE');await window.SHERICERI_VOICE_BRIDGE.speak(next,lang);finish('local-bridge-fallback');return;}",
      "const localTtsReady=!!(window.SHERICERI_VOICE_BRIDGE?.capabilities?.tts || window.SHERICERI_VOICE_BRIDGE?.isReady&&await window.SHERICERI_VOICE_BRIDGE.isReady(lang));if(localTtsReady){sheriDiagSet('Kinyarwanda TTS fallback','LOCAL NATIVE BRIDGE');await window.SHERICERI_VOICE_BRIDGE.speak(next,lang);finish('local-bridge-fallback');return;}"
    );
    html=html.replace(
      "if(window.SHERICERI_VOICE_BRIDGE?.speak){await window.SHERICERI_VOICE_BRIDGE.speak(next,lang);finish('local-bridge-complete');return;}",
      "const localTtsReady=!!(window.SHERICERI_VOICE_BRIDGE?.capabilities?.tts || window.SHERICERI_VOICE_BRIDGE?.isReady&&await window.SHERICERI_VOICE_BRIDGE.isReady(lang));if(localTtsReady){await window.SHERICERI_VOICE_BRIDGE.speak(next,lang);finish('local-bridge-complete');return;}"
    );
    const headers=new Headers(response.headers);
    headers.delete('content-length');
    headers.delete('content-encoding');
    headers.delete('etag');
    headers.set('content-type','text/html; charset=utf-8');
    return new Response(html,{status:response.status,statusText:response.statusText,headers});
  }catch(_){return response;}
}

async function fetchAndPatch(request){
  const response=await fetch(request,{cache:'no-store'});
  return patchAppResponse(response);
}

self.addEventListener('install',event=>{
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async cache=>{
        try{
          const response=await fetch(APP_URL,{cache:'no-store'});
          const patched=await patchAppResponse(response);
          if(patched&&patched.ok)await cache.put(APP_URL,patched);
        }catch(_){}
        // Pre-cache the official AIBOSX logo so the app remains branded offline.
        try{const logo=await fetch(BRAND_LOGO_URL,{cache:'reload'});if(logo&&logo.ok)await cache.put(BRAND_LOGO_URL,logo.clone());}catch(_){}
        // Keep the brand slogan visible when the merchant opens the app offline.
        try{const slogan=await fetch(BRAND_SLOGAN_URL,{cache:'reload'});if(slogan&&slogan.ok)await cache.put(BRAND_SLOGAN_URL,slogan.clone());}catch(_){}
        // Cache every first-party script needed by the full business workspace.
        // These modules may be opened lazily, so relying only on runtime caching
        // would leave a fresh offline browser without payroll/contractor/POS UI.
        for(const asset of CORE_ASSETS){
          const assetUrl=new URL(asset,self.registration.scope).href;
          try{
            const request=new Request(assetUrl,{cache:'no-store'});
            const response=await fetch(request);
            if(response&&response.ok)await cache.put(assetUrl,response.clone());
          }catch(error){console.warn('[AIBOSX SW] first-party precache will retry from page context',asset,error)}
        }
        // Supabase and ZXing are classic scripts and may be cached as opaque
        // no-cors responses. They remain optional during install because normal
        // online authentication can recover from either CDN after connectivity.
        for(const url of [
          'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',
          'https://unpkg.com/@supabase/supabase-js@2',
          ZXING_FALLBACK_URL
        ]){
          try{
            const request=new Request(url,{mode:'no-cors',cache:'no-store'});
            const response=await fetch(request);
            if(response&&(response.ok||response.type==='opaque'))await cache.put(request,response.clone());
          }catch(_){}
        }
        // Reports, spreadsheets and document previews are part of the browser
        // business workflow. Cache their CORS-enabled module/script responses so
        // these exports remain usable offline after the first successful install.
        for(const url of EXPORT_RUNTIME_ASSETS){
          try{
            const request=new Request(url,{mode:'cors',cache:'no-store'});
            const response=await fetch(request);
            if(response&&response.ok)await cache.put(request,response.clone());
          }catch(error){console.warn('[AIBOSX SW] export precache will retry from page context',url,error)}
        }
      })
      .then(()=>self.skipWaiting())
  );
});

self.addEventListener('activate',event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(
        keys.filter(k=>k.startsWith('shericeri-preview-')&&k!==CACHE_NAME).map(k=>caches.delete(k))
      ))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener('message',event=>{
  const type=event.data?.type;
  if(type==='SKIP_WAITING')self.skipWaiting();
  if(type==='CLIENT_READY'&&event.source?.postMessage)event.source.postMessage({type:'SHERICERI_SW_READY',version:RELEASE,cache:CACHE_NAME});
});

self.addEventListener('sync',event=>{
  if(event.tag!=='shericeri-outbox-sync')return;
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(clients=>clients.forEach(client=>client.postMessage({type:'SHERICERI_SYNC_REQUEST'}))));
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  if(request.mode==='navigate'){
    event.respondWith(fetchAndPatch(request).then(response=>{
      if(response&&response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(APP_URL,copy)).catch(()=>{});}
      return response;
    }).catch(()=>caches.match(APP_URL)));
    return;
  }
  const url=new URL(request.url);
  const isSupabaseRuntime=(url.hostname==='cdn.jsdelivr.net'&&url.pathname.startsWith('/npm/@supabase/supabase-js@2'))||
    (url.hostname==='unpkg.com'&&url.pathname.startsWith('/@supabase/supabase-js@2'));
  const isZxingRuntime=url.hostname==='unpkg.com'&&url.pathname==='/@zxing/library@0.21.3/umd/index.min.js';
  const isExportRuntime=EXPORT_RUNTIME_ASSETS.includes(url.href);
  if(isSupabaseRuntime||isZxingRuntime||isExportRuntime){
    event.respondWith(caches.open(CACHE_NAME).then(async cache=>{
      const cached=await cache.match(request);
      if(cached)return cached;
      const response=await fetch(request);
      if(response&&(response.ok||response.type==='opaque'))await cache.put(request,response.clone());
      return response;
    }));
    return;
  }
  if(url.origin===location.origin){
    event.respondWith(caches.open(CACHE_NAME).then(async cache=>{
      const coreAsset=CORE_ASSETS.some(asset=>new URL(asset,self.registration.scope).pathname===url.pathname);
      // Serve the offline-critical first-party modules from the verified release
      // cache first. This is deterministic across Chromium, WebKit and Firefox.
      if(coreAsset){
        const cached=await cache.match(url.href,{ignoreSearch:true});
        if(cached)return cached;
      }
      try{
        const response=await fetch(request,{cache:'no-store'});
        if(response&&response.ok)await cache.put(request,response.clone()).catch(()=>{});
        return response;
      }catch(error){
        const cached=await cache.match(request,{ignoreSearch:true});
        if(cached)return cached;
        const app=await cache.match(APP_URL);
        if(app)return app;
        throw error;
      }
    }));
  }
});