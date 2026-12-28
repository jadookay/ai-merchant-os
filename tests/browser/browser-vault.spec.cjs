const { test, expect } = require('@playwright/test');

const BASE='http://127.0.0.1:4173/preview-live/index.html';
const USER='browser-test-user-001';
const MERCHANT='browser-test-merchant-001';
const DEVICE='browser-profile-device-001';
const PASSPHRASE='correct-horse-battery-staple-2026';

test.beforeEach(async ({ page }) => {
  await page.goto(BASE,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.AIBOSX_BROWSER_VAULT);
});

test('browser vault creates a device-bound passphrase profile and encrypts private drafts',async({page})=>{
  const result=await page.evaluate(async({USER,MERCHANT,DEVICE,PASSPHRASE})=>{
    const vault=window.AIBOSX_BROWSER_VAULT;
    const setup=await vault.setOfflinePin(PASSPHRASE,USER,MERCHANT,DEVICE);
    const profile=JSON.parse(vault.getOfflinePinProfile());
    const ciphertext=await vault.encryptOfflineDraft(USER,MERCHANT,'payroll:employee-1',JSON.stringify({salary:125000,employee:'Confidential'}));
    const plainLeak=ciphertext.includes('Confidential')||ciphertext.includes('125000');
    const restored=JSON.parse(await vault.decryptOfflineDraft(USER,MERCHANT,'payroll:employee-1',ciphertext));
    const wrongDevice=await vault.verifyOfflinePin(PASSPHRASE,USER,MERCHANT,'another-device');
    return {setup,profile,ciphertext,plainLeak,restored,wrongDevice};
  },{USER,MERCHANT,DEVICE,PASSPHRASE});
  expect(result.setup).toBe(true);
  expect(result.profile.userId).toBe(USER);
  expect(result.profile.merchantId).toBe(MERCHANT);
  expect(result.profile.deviceId).toBe(DEVICE);
  expect(result.plainLeak).toBe(false);
  expect(result.restored).toEqual({salary:125000,employee:'Confidential'});
  expect(result.wrongDevice).toBe(false);
});

test('browser vault rejects weak passphrases and wrong passphrases',async({page})=>{
  const result=await page.evaluate(async({USER,MERCHANT,DEVICE,PASSPHRASE})=>{
    const vault=window.AIBOSX_BROWSER_VAULT;
    let weakRejected=false;
    try{await vault.setOfflinePin('1234',USER,MERCHANT,DEVICE)}catch(e){weakRejected=/12 characters/i.test(e.message)}
    await vault.setOfflinePin(PASSPHRASE,USER,MERCHANT,DEVICE);
    vault.clearOfflineVaultGrant();
    const wrong=await vault.verifyOfflinePin('wrong-passphrase-000',USER,MERCHANT,DEVICE);
    const right=await vault.verifyOfflinePin(PASSPHRASE,USER,MERCHANT,DEVICE);
    return {weakRejected,wrong,right};
  },{USER,MERCHANT,DEVICE,PASSPHRASE});
  expect(result.weakRejected).toBe(true);
  expect(result.wrong).toBe(false);
  expect(result.right).toBe(true);
});

test('browser vault encrypts offline session tokens and restores them only after unlock',async({page})=>{
  const result=await page.evaluate(async({USER,MERCHANT,DEVICE,PASSPHRASE})=>{
    const vault=window.AIBOSX_BROWSER_VAULT;
    await vault.setOfflinePin(PASSPHRASE,USER,MERCHANT,DEVICE);
    const stored=await vault.storeOfflineSession('access-token-secret','refresh-token-secret',USER,MERCHANT,DEVICE);
    const raw=localStorage.getItem('aibosx_browser_offline_session_v1');
    const before=await vault.getOfflineSession();
    vault.clearOfflineVaultGrant();
    const locked=await vault.getOfflineSession();
    const unlocked=await vault.verifyOfflinePin(PASSPHRASE,USER,MERCHANT,DEVICE);
    const after=JSON.parse(await vault.getOfflineSession());
    return {stored,raw,before,locked,unlocked,after};
  },{USER,MERCHANT,DEVICE,PASSPHRASE});
  expect(result.stored).toBe(true);
  expect(result.raw).not.toContain('access-token-secret');
  expect(result.raw).not.toContain('refresh-token-secret');
  expect(result.before).toContain('access-token-secret');
  expect(result.locked).toBeNull();
  expect(result.unlocked).toBe(true);
  expect(result.after).toMatchObject({accessToken:'access-token-secret',refreshToken:'refresh-token-secret',userId:USER,merchantId:MERCHANT});
});


test('changing the browser passphrase preserves encrypted drafts and saved business data',async({page})=>{
  const result=await page.evaluate(async({USER,MERCHANT,DEVICE})=>{
    const vault=window.AIBOSX_BROWSER_VAULT;
    const oldPass='correct-horse-battery-staple-2026';
    const newPass='another-secure-phrase-with-2026';
    await vault.setOfflinePin(oldPass,USER,MERCHANT,DEVICE);
    const draft=await vault.encryptOfflineDraft(USER,MERCHANT,'contractor:invoice-9',JSON.stringify({amount:98000,reference:'INV-9'}));
    await vault.setOfflinePin(newPass,USER,MERCHANT,DEVICE);
    vault.clearOfflineVaultGrant();
    const oldAccepted=await vault.verifyOfflinePin(oldPass,USER,MERCHANT,DEVICE);
    const newAccepted=await vault.verifyOfflinePin(newPass,USER,MERCHANT,DEVICE);
    const restored=JSON.parse(await vault.decryptOfflineDraft(USER,MERCHANT,'contractor:invoice-9',draft));
    return {oldAccepted,newAccepted,restored};
  },{USER,MERCHANT,DEVICE});
  expect(result.oldAccepted).toBe(false);
  expect(result.newAccepted).toBe(true);
  expect(result.restored).toEqual({amount:98000,reference:'INV-9'});
});


test('explicitly signed-out browser can reopen offline and verify its passphrase',async({page,context,browserName})=>{
  await page.goto('http://127.0.0.1:4173/preview-live/index.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.AIBOSX_BROWSER_VAULT&&typeof window.sheriDeviceIdentity==='function');
  const swSupported=await page.evaluate(()=>'serviceWorker' in navigator);
  if(!swSupported)test.skip(true,'Service Workers are not supported in this browser profile');
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{timeout:15000});
  await page.evaluate(async({USER,MERCHANT,PASSPHRASE})=>{
    const device=sheriDeviceIdentity();
    await window.AIBOSX_BROWSER_VAULT.setOfflinePin(PASSPHRASE,USER,MERCHANT,device.id);
    window.__AIBOSX_ENSURE_OFFLINE_PIN_BUTTON?.();
  },{USER,MERCHANT,PASSPHRASE});
  await context.setOffline(true);
  if(browserName!=='webkit')await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('#authScreen')).toBeVisible();
  await expect(page.locator('#aibosxOfflinePinButton')).toBeVisible();
  await page.locator('#aibosxOfflinePinButton').click();
  const password=page.locator('input[type="password"]').last();
  await expect(password).toBeVisible();
  await password.fill(PASSPHRASE);
  await page.getByRole('button',{name:'Unlock',exact:true}).click();
  await page.waitForFunction(()=>window.__SHERI_OFFLINE_PIN_PROFILE?.userId==='browser-test-user-001');
  await context.setOffline(false);
});
