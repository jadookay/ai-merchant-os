/* AIBOSX browser-native offline vault.
 * Uses WebCrypto AES-256-GCM and a user-chosen 12+ character offline passphrase.
 * This is origin/profile-bound browser protection, not Android Keystore or a
 * hardware-backed authenticator. It fails closed without secure WebCrypto.
 */
(function(){
  'use strict';
  const CACHE_NAME='shericeri-preview-v14.4-aibos-sync-v108';
  const CORE_CACHE_ASSETS=['./browser-offline-vault.js','./payroll.js?v=1','./contractors.js?v=1','./pos-payment-summary.js?v=3'];
  const EXPORT_CACHE_ASSETS=[
    'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
    'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
    'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js',
    'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.0.269/build/pdf.mjs',
    'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.0.269/build/pdf.worker.min.mjs'
  ];
  async function precacheBrowserAssets(){
    if(!globalThis.isSecureContext||!navigator.serviceWorker||!navigator.onLine||!globalThis.caches||globalThis.AIBOSX_NATIVE)return false;
    try{
      await navigator.serviceWorker.ready;
      const cache=await caches.open(CACHE_NAME);
      let complete=true;
      for(const asset of CORE_CACHE_ASSETS){
        const url=new URL(asset,document.baseURI).href;
        try{const response=await fetch(url,{cache:'no-store'});if(!response.ok)throw new Error('HTTP '+response.status);await cache.put(url,response.clone())}
        catch(error){complete=false;console.warn('[AIBOSX browser cache] first-party asset unavailable',url,error)}
      }
      for(const url of EXPORT_CACHE_ASSETS){
        try{const request=new Request(url,{mode:'cors',cache:'no-store'});const response=await fetch(request);if(!response.ok)throw new Error('HTTP '+response.status);await cache.put(request,response.clone())}
        catch(error){complete=false;console.warn('[AIBOSX browser cache] export asset unavailable',url,error)}
      }
      return complete;
    }catch(error){console.warn('[AIBOSX browser cache] pre-cache unavailable',error);return false}
  }
  globalThis.__AIBOSX_BROWSER_CACHE_READY=precacheBrowserAssets();
  if(typeof window!=='undefined')window.addEventListener('online',()=>{globalThis.__AIBOSX_BROWSER_CACHE_READY=precacheBrowserAssets()});
  const PROFILE_KEY='aibosx_browser_offline_profile_v1';
  const SESSION_KEY='aibosx_browser_offline_session_v1';
  const LOCK_KEY='aibosx_browser_offline_lock_v1';
  const ITERATIONS=600000;
  const SENTINEL='AIBOSX_BROWSER_VAULT_VALID_V1';
  let unlockedKey=null;
  let unlockedUserId=null;
  let unlockedMerchantId=null;
  let unlockedDeviceId=null;
  let unlockedRawKey=null;

  const bytesToB64=bytes=>{
    let binary='';
    for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
    return btoa(binary);
  };
  const b64ToBytes=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
  const cryptoReady=()=>!!(globalThis.isSecureContext&&globalThis.crypto?.subtle&&globalThis.crypto?.getRandomValues);
  const profile=()=>{
    try{return JSON.parse(localStorage.getItem(PROFILE_KEY)||'null')}catch(_){return null}
  };
  const aad=(userId,merchantId,deviceId,purpose)=>new TextEncoder().encode(['AIBOSX-BROWSER-VAULT-v1',userId,merchantId,deviceId,purpose].join('|'));
  async function deriveWrappingKey(passphrase,salt){
    if(!cryptoReady())throw new Error('Secure browser storage requires HTTPS and WebCrypto. No private data was saved.');
    const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(passphrase),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITERATIONS,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function encrypt(key,userId,merchantId,deviceId,purpose,plain){
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(userId,merchantId,deviceId,purpose)},key,new TextEncoder().encode(plain));
    return JSON.stringify({v:1,iv:bytesToB64(iv),ciphertext:bytesToB64(new Uint8Array(cipher))});
  }
  async function decrypt(key,userId,merchantId,deviceId,purpose,envelope){
    const box=typeof envelope==='string'?JSON.parse(envelope):envelope;
    if(!box||box.v!==1||!box.iv||!box.ciphertext)throw new Error('Unsupported browser vault envelope.');
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64ToBytes(box.iv),additionalData:aad(userId,merchantId,deviceId,purpose)},key,b64ToBytes(box.ciphertext));
    return new TextDecoder().decode(plain);
  }
  function contextMatches(userId,merchantId,deviceId){
    return !!(unlockedKey&&unlockedUserId===String(userId)&&unlockedMerchantId===String(merchantId)&&unlockedDeviceId===String(deviceId));
  }
  function getLock(){
    try{return JSON.parse(localStorage.getItem(LOCK_KEY)||'{}')}catch(_){return {}}
  }
  function assertNotLocked(){
    const lock=getLock();
    if(Number(lock.until||0)>Date.now())throw new Error('Offline vault temporarily locked after repeated incorrect passphrases. Reconnect or try again after the lock period.');
  }
  function recordFailure(){
    const lock=getLock(),attempts=Number(lock.attempts||0)+1;
    const delay=attempts>=5?Math.min(15*60*1000,Math.pow(2,attempts-5)*30*1000):0;
    localStorage.setItem(LOCK_KEY,JSON.stringify({attempts,until:delay?Date.now()+delay:0}));
  }
  function clearFailures(){localStorage.removeItem(LOCK_KEY)}
  function clearGrant(){
    unlockedKey=null;unlockedRawKey=null;unlockedUserId=null;unlockedMerchantId=null;unlockedDeviceId=null;
  }

  const api={
    getOfflinePinProfile(){
      const p=profile();
      return p?JSON.stringify({userId:p.userId,merchantId:p.merchantId,deviceId:p.deviceId,version:p.version,platform:'browser'}):null;
    },
    async setOfflinePin(passphrase,userId,merchantId,deviceId){
      const classes=[/[a-z]/.test(passphrase||''),/[A-Z]/.test(passphrase||''),/[0-9]/.test(passphrase||''),/[^A-Za-z0-9]/.test(passphrase||'')].filter(Boolean).length;
      const words=String(passphrase||'').trim().split(/\s+/).filter(Boolean).length;
      if(typeof passphrase!=='string'||passphrase.length<12||(classes<3&&words<4))throw new Error('Use a strong browser offline passphrase: at least 12 characters with 3 character types, or at least 4 words. A four-digit PIN is not secure enough for browser storage.');
      if(!cryptoReady())throw new Error('Secure browser storage requires HTTPS and WebCrypto. No private data was saved.');
      const uid=String(userId),mid=String(merchantId),did=String(deviceId);
      const existing=profile();
      let rawKey;
      if(existing&&existing.userId===uid&&existing.merchantId===mid&&existing.deviceId===did){
        if(!contextMatches(uid,mid,did)||!unlockedRawKey)throw new Error('Unlock the current browser vault before changing its passphrase so saved drafts remain accessible.');
        rawKey=new Uint8Array(unlockedRawKey);
      }else{
        rawKey=crypto.getRandomValues(new Uint8Array(32));
      }
      const salt=crypto.getRandomValues(new Uint8Array(16));
      const wrappingKey=await deriveWrappingKey(passphrase,salt);
      const key=await crypto.subtle.importKey('raw',rawKey,{name:'AES-GCM'},false,['encrypt','decrypt']);
      const wrappedKey=await encrypt(wrappingKey,uid,mid,did,'wrapped-key',bytesToB64(rawKey));
      const verifier=await encrypt(key,uid,mid,did,'verifier',SENTINEL);
      const next={version:1,userId:uid,merchantId:mid,deviceId:did,salt:bytesToB64(salt),wrappedKey,verifier,iterations:ITERATIONS,createdAt:new Date().toISOString()};
      localStorage.setItem(PROFILE_KEY,JSON.stringify(next));
      clearFailures();
      unlockedKey=key;unlockedRawKey=rawKey;unlockedUserId=uid;unlockedMerchantId=mid;unlockedDeviceId=did;
      return true;
    },
    async verifyOfflinePin(passphrase,userId,merchantId,deviceId){
      assertNotLocked();
      const p=profile();
      if(!p||p.version!==1||p.userId!==String(userId)||p.merchantId!==String(merchantId)||p.deviceId!==String(deviceId))return false;
      try{
        const wrappingKey=await deriveWrappingKey(passphrase,b64ToBytes(p.salt));
        const rawKey=b64ToBytes(await decrypt(wrappingKey,p.userId,p.merchantId,p.deviceId,'wrapped-key',p.wrappedKey));
        const key=await crypto.subtle.importKey('raw',rawKey,{name:'AES-GCM'},false,['encrypt','decrypt']);
        const check=await decrypt(key,p.userId,p.merchantId,p.deviceId,'verifier',p.verifier);
        if(check!==SENTINEL)throw new Error('Invalid vault verifier');
        unlockedKey=key;unlockedRawKey=rawKey;unlockedUserId=p.userId;unlockedMerchantId=p.merchantId;unlockedDeviceId=p.deviceId;
        clearFailures();
        return true;
      }catch(_){recordFailure();return false}
    },
    async authorizeOfflineVault(userId,merchantId,deviceId){
      return contextMatches(userId,merchantId,deviceId);
    },
    clearOfflineVaultGrant:clearGrant,
    async encryptOfflineDraft(userId,merchantId,recordId,plain){
      if(!contextMatches(userId,merchantId,profile()?.deviceId))throw new Error('Unlock the browser offline vault before saving private business information.');
      return encrypt(unlockedKey,String(userId),String(merchantId),unlockedDeviceId,'draft:'+String(recordId),String(plain));
    },
    async decryptOfflineDraft(userId,merchantId,recordId,envelope){
      if(!contextMatches(userId,merchantId,profile()?.deviceId))throw new Error('Unlock the browser offline vault before opening private business information.');
      return decrypt(unlockedKey,String(userId),String(merchantId),unlockedDeviceId,'draft:'+String(recordId),envelope);
    },
    async storeOfflineSession(accessToken,refreshToken,userId,merchantId,deviceId){
      if(!contextMatches(userId,merchantId,deviceId))return false;
      const raw=JSON.stringify({accessToken,refreshToken,userId:String(userId),merchantId:String(merchantId)});
      localStorage.setItem(SESSION_KEY,await encrypt(unlockedKey,String(userId),String(merchantId),String(deviceId),'session',raw));
      return true;
    },
    async getOfflineSession(){
      const p=profile();
      if(!p||!contextMatches(p.userId,p.merchantId,p.deviceId))return null;
      const box=localStorage.getItem(SESSION_KEY);
      if(!box)return null;
      try{return await decrypt(unlockedKey,p.userId,p.merchantId,p.deviceId,'session',box)}catch(_){return null}
    },
    clearOfflineSession(){localStorage.removeItem(SESSION_KEY);return true},
    clearOfflinePin(){
      clearGrant();localStorage.removeItem(PROFILE_KEY);localStorage.removeItem(SESSION_KEY);localStorage.removeItem(LOCK_KEY);return true;
    },
    isBrowserVault:true
  };
  globalThis.AIBOSX_BROWSER_VAULT=api;
})();
