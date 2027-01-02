import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const java=readFileSync(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java',import.meta.url),'utf8');
const html=readFileSync(new URL('../preview-live/index.html',import.meta.url),'utf8');
const payroll=readFileSync(new URL('../preview-live/payroll.js',import.meta.url),'utf8');
const contractors=readFileSync(new URL('../preview-live/contractors.js',import.meta.url),'utf8');

test('private offline drafts are encrypted by a separate Android Keystore AES-GCM key',()=>{
  assert.match(java,/aibosx_offline_vault_aes_v1/);
  assert.match(java,/KeyStore\.getInstance\("AndroidKeyStore"\)/);
  assert.match(java,/Cipher\.getInstance\("AES\/GCM\/NoPadding"\)/);
  assert.match(java,/OFFLINE_VAULT_GRANT_MS/);
  const pinSetup=java.slice(java.indexOf('public boolean setOfflinePin('),java.indexOf('public String getOfflinePinProfile('));
  assert.match(pinSetup,/offlineVaultUnlockedUserId = userId/);
  assert.match(pinSetup,/offlineVaultUnlockedMerchantId = merchantId/);
  assert.match(pinSetup,/offlineVaultUnlockUntil = System\.currentTimeMillis\(\) \+ OFFLINE_VAULT_GRANT_MS/);
  assert.match(java,/public boolean authorizeOfflineVault\(/);
  assert.match(java,/public String encryptOfflineDraft\(/);
  assert.match(java,/public String decryptOfflineDraft\(/);
  assert.match(java,/AIBOSX-OFFLINE-DRAFT-v1\|/);
  assert.match(java,/cipher\.updateAAD\(aad\.getBytes/);
  assert.match(java,/offlineVaultGrantValid\(userId, merchantId\)/);
  assert.match(java,/plainText\.length\(\) > 262144/);
});

test('IndexedDB stores encrypted envelopes only and binds drafts to the signed-in merchant and user',()=>{
  assert.match(html,/bridge\.encryptOfflineDraft\(session\.user\.id,state\.merchant\.id,id,JSON\.stringify\(record\)\)/);
  assert.match(html,/ciphertext:encrypted/);
  assert.match(html,/bridge\.decryptOfflineDraft\(session\.user\.id,state\.merchant\.id,id,row\.ciphertext\)/);
  assert.match(html,/x\.merchant_id===state\.merchant\.id&&x\.user_id===session\.user\.id/);
  assert.match(html,/clearOfflineVaultGrant/);
});

test('payroll employee cache and offline employee drafts use the encrypted vault',()=>{
  assert.match(payroll,/sheriStoreSecureDraft\('payroll_employee_cache','directory',records\)/);
  assert.match(payroll,/sheriStoreSecureDraft\('payroll_employee_draft',row\.id,row\)/);
  assert.match(payroll,/sheriLoadSecureDrafts\('payroll_employee_draft'\)/);
  assert.match(payroll,/async function syncPendingPayrollDrafts\(/);
  assert.match(payroll,/matching payroll record already exists/i);
  assert.match(payroll,/payrollIsOffline\(\)\)throw new Error\(t\('offlineOnlineOnly'\)\)/);
  assert.match(payroll,/sheriStoreSecureDraft\('payroll_rules_cache','rwanda',rules\)/);
  assert.match(payroll,/sheriStoreSecureDraft\('payroll_reminders_cache','open',data\)/);
  assert.match(payroll,/if\(payrollIsOffline\(\)\)throw new Error\(t\('offlineOnlineOnly'\)\)/);
  assert.match(payroll,/offlineReadOnly/);
});

test('contractor and invoice drafts are encrypted and synced through authorized RPCs only',()=>{
  assert.match(contractors,/sheriStoreSecureDraft\('contractor_draft'/);
  assert.match(contractors,/sheriStoreSecureDraft\('contractor_invoice_draft'/);
  assert.match(contractors,/async function syncOfflineContractorDrafts\(/);
  assert.match(contractors,/shericeri_register_contractor/);
  assert.match(contractors,/shericeri_record_contractor_invoice/);
  assert.match(contractors,/if\(contractorsOffline\(\)\)return sheriToast\(t\('offlineOnlineOnly'\),'error'\)/);
  assert.match(contractors,/data\.remittances\.filter\(x=>x\.status!=='draft_local'\)/);
  assert.match(contractors,/A remittance draft is only a preparation note/);
});

test('device migration backups are passphrase-encrypted, merchant-bound and conflict-safe',()=>{
  assert.match(html,/AIBOSX-DEVICE-BACKUP/);
  assert.match(html,/iterations:310000/);
  assert.match(html,/name:'PBKDF2'/);
  assert.match(html,/name:'AES-GCM'/);
  assert.match(html,/payload\.userId!==session\.user\.id\|\|payload\.merchantId!==state\.merchant\.id/);
  assert.match(html,/sheriMigrationBelongsToMerchant/);
  assert.match(html,/A local record conflicts with this backup/);
  assert.match(html,/bridge\.encryptOfflineDraft\(session\.user\.id,state\.merchant\.id,draftKey,JSON\.stringify\(draft\.record\)\)/);
  assert.match(html,/Sign-in and offline PIN were not transferred/);
  assert.match(html,/SHERI_MIGRATION_STORES=\['merchants','products','sales','expenses','outbox','conflicts'/);
  const start=html.indexOf('const SHERI_MIGRATION_STORES');
  const end=html.indexOf('async function sheriClearMerchantLocalData',start);
  assert.ok(start>=0&&end>start);
  assert.doesNotThrow(()=>new vm.Script(html.slice(start,end),{filename:'offline-migration-backup.js'}));
});

test('V14-to-V15 migration uses a checksum-verified IndexedDB-only backup and same-key release upgrade',()=>{
  const migration=readFileSync(new URL('../scripts/migrate-v14-v15.ps1',import.meta.url),'utf8');
  const gradle=readFileSync(new URL('../android/app/build.gradle',import.meta.url),'utf8');
  const workflow=readFileSync(new URL('../.github/workflows/build-android-apk.yml',import.meta.url),'utf8');
  assert.match(migration,/app_webview\/Default\/IndexedDB/);
  assert.match(migration,/run-as/);
  assert.match(migration,/Get-FileHash/);
  assert.match(migration,/Invoke-Adb @\('uninstall',\$Package\)/);
  assert.match(migration,/Invoke-Adb @\('install','-r',\$ReleaseApk\)/);
  assert.match(migration,/AIBOSX-V14-IndexedDB-Backup/);
  assert.match(migration,/SharedPreferences and Android Keystore material are intentionally excluded/);
  assert.match(migration,/Rfc2898DeriveBytes/);
  assert.match(migration,/310000/);
  assert.match(migration,/Aes\]::Create/);
  assert.match(migration,/HMACSHA256/);
  assert.match(migration,/Backup passphrase is incorrect or the file has been changed/);
  assert.match(migration,/MIGRATION_BACKUP_CRYPTO_SELF_TEST=PASS/);
  assert.match(migration,/CryptoSelfTest/);
  assert.match(migration,/Assert-MigrationApk/);
  assert.match(migration,/1f6f5a89477b9e6000809e848b0e1172440627508b044fb5e204ae9d4355a82d/);
  assert.ok(migration.indexOf('Assert-MigrationApk -Path $ReleaseApk')<migration.indexOf("Invoke-Adb @('uninstall',$Package)"),'Both migration APKs must pass package/version/signature checks before V14 is uninstalled.');
  assert.match(migration,/tar -tf \$rawTar/);
  assert.match(migration,/cat '\$RemoteArchive' \| run-as \$Package sh -c 'cat > \$InternalArchive'/);
  assert.match(migration,/tar','-xf',\$InternalArchive/);
  assert.doesNotMatch(migration,/tar','-xf',\$RemoteArchive/);
  assert.match(workflow,/Validate encrypted V14 migration backup helper/);
  assert.ok(migration.indexOf('Unprotect-BackupFile -InputPath')<migration.indexOf("Invoke-Adb @('uninstall',$Package)"),'V14 must not be uninstalled before the encrypted backup is decrypted');
  assert.match(gradle,/if \(System\.getenv\('AIBOS_UPLOAD_STORE_FILE'\)\)/);
  assert.match(gradle,/signingConfig signingConfigs\.release/);
  assert.match(workflow,/AIBOS_UPLOAD_KEYSTORE_BASE64/);
  assert.match(workflow,/AIBOSX-V17-Speed-Auth-Legal-Release/);
  assert.match(workflow,/1f6f5a89477b9e6000809e848b0e1172440627508b044fb5e204ae9d4355a82d/);
});

test('multi-device payroll and contractor duplicate checks compare every user-entered field',()=>{
  const payrollSync=payroll.slice(payroll.indexOf('async function syncPendingPayrollDrafts('),payroll.indexOf('window.aibosPayrollEditEmployee='));
  assert.match(payrollSync,/\.select\('\*'\)/);
  for(const field of ['employment_type','job_title','department','taxable_benefits_in_kind','other_recurring_earnings','tax_identifier','rssb_member_number','compensation_effective_from','compensation_change_reason','casual_days_in_tax_year','casual_criteria_confirmed','secondary_employer_confirmed','status'])assert.ok(payrollSync.includes('existing.'+field),field);
  const contractorSync=contractors.slice(contractors.indexOf('async function syncOfflineContractorDrafts('),contractors.indexOf('function settle('));
  assert.match(contractorSync,/\.select\('\*'\)/);
  for(const field of ['contractor_kind','trading_name','tin','email','phone','rssb_self_managed','rssb_member_number','engagement_type','contract_end','rra_notified_on','notes'])assert.ok(contractorSync.includes('existing.'+field),field);
});


test('multi-device payroll and contractor unique-key races re-read and preserve differing drafts',()=>{
  const payrollSync=payroll.slice(payroll.indexOf('async function syncPendingPayrollDrafts('),payroll.indexOf('window.aibosPayrollEditEmployee='));
  const contractorSync=contractors.slice(contractors.indexOf('async function syncOfflineContractorDrafts('),contractors.indexOf('function settle('));
  for(const [name,source] of [['payroll employee',payrollSync],['payroll run',payrollSync],['contractor',contractorSync],['contractor invoice',contractorSync]]){
    assert.match(source,/error\.code!=='23505'/,name+' must only treat unique-key violations as a possible race');
    assert.match(source,/if\(!same\)\{conflicts\+\+;continue;?\}/,name+' must retain differing drafts as conflicts');
    assert.match(source,/rereadError/,name+' must verify the winning concurrent row');
  }
  assert.match(payrollSync,/\.eq\('employee_number',row\.employee_number\)/);
  assert.match(payrollSync,/\.eq\('run_number',args\.p_run_number\)/);
  assert.match(contractorSync,/\.eq\('contractor_code',args\.p_contractor_code\)/);
  assert.match(contractorSync,/\.eq\('invoice_number',args\.p_invoice_number\)/);
  for(const field of ['employment_type','job_title','department','taxable_benefits_in_kind','other_recurring_earnings','tax_identifier','rssb_member_number','compensation_effective_from','compensation_change_reason','casual_days_in_tax_year','casual_criteria_confirmed','secondary_employer_confirmed','status'])assert.ok(payrollSync.includes('raced.'+field),'concurrent payroll comparison: '+field);
  for(const field of ['contractor_kind','trading_name','tin','email','phone','rssb_self_managed','rssb_member_number','engagement_type','contract_end','rra_notified_on','notes'])assert.ok(contractorSync.includes('raced.'+field),'concurrent contractor comparison: '+field);
  assert.match(contractorSync,/raced\.contractor_id===args\.p_contractor_id/);
  assert.match(contractorSync,/Number\(raced\.gross_amount\)===Number\(args\.p_gross_amount\)/);
});

test('V15 migration restore commits business records and re-encrypted private drafts atomically',()=>{
  const helperStart=html.indexOf('async function sheriMigrationCommitRestoreAtomically(');
  const helperEnd=html.indexOf('function sheriRenderMigrationBackupPanel()',helperStart);
  assert.ok(helperStart>=0&&helperEnd>helperStart,'atomic migration helper must exist');
  const helper=html.slice(helperStart,helperEnd);
  assert.match(helper,/db\.transaction\(stores,'readwrite'\)/);
  assert.match(helper,/for\(const store of SHERI_MIGRATION_STORES\)/);
  assert.match(helper,/tx\.objectStore\('meta'\)\.put\(row\)/);
  assert.match(helper,/tx\.oncomplete/);
  assert.match(helper,/tx\.onabort/);
  const importStart=html.indexOf('async function sheriImportMigrationBackup(');
  const importEnd=html.indexOf('async function sheriClearMerchantLocalData',importStart);
  assert.ok(importStart>=0&&importEnd>importStart,'migration importer must exist');
  const importer=html.slice(importStart,importEnd);
  assert.match(importer,/bridge\.encryptOfflineDraft/);
  assert.match(importer,/sheriMigrationCommitRestoreAtomically\(db,additions,draftRows\)/);
  assert.doesNotMatch(importer,/await sheriBulkPut\(/);
  assert.doesNotMatch(importer,/await sheriStoreSecureDraft\(/);
});


test('atomic migration restore writes real business rows and encrypted draft envelopes, and aborts partial writes',async()=>{
  const helperStart=html.indexOf('const SHERI_MIGRATION_STORES=');
  const helperEnd=html.indexOf('function sheriRenderMigrationBackupPanel()',helperStart);
  assert.ok(helperStart>=0&&helperEnd>helperStart,'migration store and atomic helper source must exist');
  const helperSource=html.slice(helperStart,helperEnd);
  const context={};
  vm.runInNewContext(helperSource,context,{filename:'migration-atomic-restore.js'});
  class FakeIndexedDB {
    constructor(failStore=null){this.data=new Map();this.failStore=failStore;}
    transaction(names){
      const staged=new Map(names.map(name=>[name,new Map()]));
      let aborted=false;
      const tx={
        objectStore:name=>({put:row=>{
          if(this.failStore===name)throw new Error('simulated DataCloneError');
          staged.get(name).set(row.key,structuredClone(row));
          return {};
        }}),
        abort:()=>{aborted=true;queueMicrotask(()=>tx.onabort?.())}
      };
      queueMicrotask(()=>{
        if(aborted)return;
        for(const [name,rows] of staged){
          if(!this.data.has(name))this.data.set(name,new Map());
          for(const [key,row] of rows)this.data.get(name).set(key,row);
        }
        tx.oncomplete?.();
      });
      return tx;
    }
  }
  const draftEnvelope={key:'secure-offline-draft:merchant-1:payroll_employee:employee-1',kind:'secure_offline_draft',merchant_id:'merchant-1',user_id:'user-1',ciphertext:'AES-GCM:test-ciphertext'};
  const additions={merchants:[{key:'merchant-1',id:'merchant-1',name:'Test shop'}],sales:[{key:'sale-1',merchant_id:'merchant-1',total:12500}],products:[{key:'product-1',merchant_id:'merchant-1',name:'Rice',quantity:8}]};
  const db=new FakeIndexedDB();
  const restored=await context.sheriMigrationCommitRestoreAtomically(db,additions,[draftEnvelope]);
  assert.equal(restored,1);
  assert.equal(db.data.get('merchants').get('merchant-1').name,'Test shop');
  assert.equal(db.data.get('sales').get('sale-1').total,12500);
  assert.equal(db.data.get('products').get('product-1').quantity,8);
  assert.equal(db.data.get('meta').get(draftEnvelope.key).ciphertext,'AES-GCM:test-ciphertext');

  const failingDb=new FakeIndexedDB('sales');
  await assert.rejects(context.sheriMigrationCommitRestoreAtomically(failingDb,additions,[draftEnvelope]),/simulated DataCloneError/);
  assert.equal(failingDb.data.size,0,'a failed write must roll back all earlier queued writes');
});

test('all newly introduced offline payroll and contractor messages include Kiswahili',()=>{
  for(const source of [payroll,contractors]){
    assert.match(source,/sw:\{/);
    for(const key of ['offlineNoCache','offlineSaved','offlineDraft','offlinePending','offlineSync','offlineOnlineOnly'])assert.ok(source.includes(key),key);
  }
  assert.match(contractors,/draftNotPaid:/);
});

test('offline payroll and contractor modules remain valid JavaScript',()=>{
  assert.doesNotThrow(()=>new vm.Script(payroll,{filename:'payroll.js'}));
  assert.doesNotThrow(()=>new vm.Script(contractors,{filename:'contractors.js'}));
});

test('offline PIN remains a separate device-bound unlock after explicit sign-out',()=>{
  const pinStart=html.indexOf('function ensureUnlockButton()');
  const pinEnd=html.indexOf('function ensureSettingsPinButton()',pinStart);
  assert.ok(pinStart>=0&&pinEnd>pinStart,'offline PIN sign-in flow must exist');
  const pinFlow=html.slice(pinStart,pinEnd);
  assert.match(pinFlow,/function ensureUnlockButton\(/);
  assert.match(pinFlow,/button\.addEventListener\('click',unlockWithPin\)/);
  assert.match(pinFlow,/async function unlockWithPin\(/);
  assert.match(pinFlow,/sheriIsActuallyOffline\(\)/);
  assert.match(pinFlow,/b\?\.verifyOfflinePin\?\.\(\.\.\.\(b\?\.isBrowserVault\?\[pin,profile\.userId,profile\.merchantId,sheriDeviceIdentity\(\)\.id\]:\[pin,profile\.userId,profile\.merchantId\]\)\)/);
  assert.match(pinFlow,/snapshot\.device_id!==device\.id/);
  assert.match(pinFlow,/snapshot\.user_id!==profile\.userId/);
  assert.match(pinFlow,/cached\.user_id===profile\.userId/);
  assert.match(pinFlow,/merchantProfileComplete\(state\.merchant\)/);
  assert.match(pinFlow,/session=\{user:\{id:profile\.userId\},access_token:null,offlinePinUnlock:true\}/);
  assert.match(pinFlow,/document\.getElementById\('appRoot'\)\.style\.display=''/);
  const signOutStart=html.indexOf('async function signOut()');
  const signOutEnd=html.indexOf('// ── Data loading',signOutStart);
  const signOut=html.slice(signOutStart,signOutEnd);
  assert.match(signOut,/sheriClearOfflineAuthorization\(\)/);
  assert.match(signOut,/clearOfflineVaultGrant/);
  assert.doesNotMatch(signOut,/clearOfflinePin|deleteOfflinePin|removeOfflinePin/);
  const javaPin=java.slice(java.indexOf('public boolean setOfflinePin('),java.indexOf('public String getOfflinePinProfile('));
  assert.match(javaPin,/\.putString\("user_id", userId\)/);
  assert.match(javaPin,/\.putString\("merchant_id", merchantId\)/);
  assert.match(java,/public boolean verifyOfflinePin\(/);
  assert.match(java,/prefs\.getLong\("expires_at", 0L\) <= now/);
  assert.match(java,/prefs\.getLong\("locked_until", 0L\) > now/);
});
