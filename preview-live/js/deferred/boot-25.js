
(function(){
  'use strict';
  const bridge=()=>window.AIBOSX_NATIVE||window.AIBOSX_BROWSER_VAULT;
  const tr=(en,fr,rw,sw)=>typeof sheriLocalized==='function'?sheriLocalized(en,fr,rw,sw):en;
  const readProfile=()=>{
    try{
      const raw=bridge()?.getOfflinePinProfile?.();
      return raw?JSON.parse(raw):null;
    }catch(_){return null}
  };
  let pinDialogOpen=false;
  function showPinDialog(mode){
    if(pinDialogOpen)return Promise.resolve(null);
    pinDialogOpen=true;
    return new Promise(resolve=>{
      const setup=mode==='setup';
      const browserMode=!!bridge()?.isBrowserVault;
      const overlay=document.createElement('div');
      overlay.style.cssText='position:fixed;inset:0;z-index:100500;background:rgba(2,6,23,.72);display:flex;align-items:center;justify-content:center;padding:20px';
      const card=document.createElement('div');
      card.style.cssText='width:min(390px,100%);background:var(--card,#fff);color:var(--text,#111827);border:1px solid var(--border,#d1d5db);border-radius:18px;padding:22px;box-shadow:0 24px 70px rgba(0,0,0,.32)';
      const title=document.createElement('h2');
      title.style.cssText='margin:0 0 8px;font-size:21px';
      title.textContent=browserMode?(setup?tr('Create browser offline passphrase','Créer la phrase secrète hors ligne du navigateur','Shyiraho ijambo ry’ibanga rya browser','Unda kauli ya siri ya kivinjari'):tr('Unlock browser workspace','Déverrouiller l’espace du navigateur','Fungura ububiko bwa browser','Fungua eneo la kazi la kivinjari')):(setup?tr('Create your offline PIN','Créer votre code PIN hors ligne','Shyiraho PIN yo gukoresha udafite internet','Weka PIN yako ya nje ya mtandao'):tr('Unlock your saved workspace','Déverrouiller votre espace enregistré','Fungura ububiko bwawe bwabitswe','Fungua eneo lako la kazi lililohifadhiwa'));
      const desc=document.createElement('p');
      desc.style.cssText='margin:0 0 16px;color:var(--muted,#64748b);font-size:13px;line-height:1.5';
      desc.textContent=browserMode
        ? (setup
          ? tr('Create a strong offline passphrase of at least 12 characters for this browser profile.','Créez une phrase secrète hors ligne d’au moins 12 caractères pour ce profil de navigateur.','Shyiraho ijambo ry’ibanga rya offline rifite nibura inyuguti 12 kuri iyi browser.','Unda kauli ya siri ya nje ya mtandao yenye angalau herufi 12 kwa kivinjari hiki.')
          : tr('Enter your browser offline passphrase.','Saisissez votre phrase secrète hors ligne.','Andika ijambo ry’ibanga rya offline.','Weka kauli yako ya siri ya nje ya mtandao.'))
        : (setup
          ? tr('Choose a four-digit PIN for this phone. It works only for a business account already verified on this device.','Choisissez un code PIN à quatre chiffres pour ce téléphone. Il fonctionne uniquement pour un compte professionnel déjà vérifié sur cet appareil.','Hitamo PIN y’imibare ine kuri iyi telefoni. Ikora gusa kuri konti y’ubucuruzi yigeze kwemezwa kuri iki gikoresho.','Chagua PIN ya tarakimu nne kwa simu hii. Itafanya kazi tu kwa akaunti ya biashara iliyothibitishwa awali kwenye kifaa hiki.')
          : tr('Enter your four-digit PIN. This unlocks only the business workspace previously authorized on this phone.','Saisissez votre code PIN à quatre chiffres. Il déverrouille uniquement l’espace professionnel déjà autorisé sur cet appareil.','Andika PIN y’imibare ine. Ifungura gusa ububiko bw’ubucuruzi bwemejwe mbere kuri iyi telefoni.','Weka PIN yako ya tarakimu nne. Hii hufungua tu eneo la biashara lililoidhinishwa awali kwenye simu hii.'));
      const makeInput=(placeholder)=>{
        const input=document.createElement('input');
        input.type='password';input.inputMode=browserMode?'text':'numeric';input.autocomplete=setup?(browserMode?'new-password':'one-time-code'):(browserMode?'current-password':'one-time-code');
        input.maxLength=browserMode?128:4;if(!browserMode)input.pattern='[0-9]{4}';input.placeholder=placeholder;
        input.style.cssText='width:100%;box-sizing:border-box;padding:13px 14px;border:1px solid var(--border,#cbd5e1);border-radius:11px;font-size:22px;letter-spacing:.45em;text-align:center;margin:7px 0;background:var(--input-bg,#fff);color:inherit';
        if(!browserMode)input.addEventListener('input',()=>{input.value=input.value.replace(/[^0-9]/g,'').slice(0,4)});
        return input;
      };
      const pin=makeInput(browserMode?tr('Offline passphrase','Phrase secrète hors ligne','Ijambo ry’ibanga rya offline','Kauli ya siri ya nje ya mtandao'):tr('4-digit PIN','Code PIN à 4 chiffres','PIN y’imibare 4','PIN ya tarakimu 4'));
      card.append(title,desc,pin);
      let confirmPin=null;
      if(setup){confirmPin=makeInput(browserMode?tr('Confirm passphrase','Confirmer la phrase secrète','Emeza ijambo ry’ibanga','Thibitisha kauli ya siri'):tr('Confirm PIN','Confirmer le PIN','Emeza PIN','Thibitisha PIN'));card.appendChild(confirmPin)}
      const status=document.createElement('div');
      status.style.cssText='min-height:20px;margin:4px 0 12px;color:#b91c1c;font-size:12px';
      card.appendChild(status);
      const actions=document.createElement('div');
      actions.style.cssText='display:flex;gap:10px;justify-content:flex-end';
      const cancel=document.createElement('button');
      cancel.type='button';cancel.className='btn secondary';
      cancel.textContent=tr('Cancel','Annuler','Hagarika','Ghairi');
      const submit=document.createElement('button');
      submit.type='button';submit.className='btn';
      submit.textContent=setup?(browserMode?tr('Save passphrase','Enregistrer la phrase secrète','Bika ijambo ry’ibanga','Hifadhi kauli ya siri'):tr('Save PIN','Enregistrer le PIN','Bika PIN','Hifadhi PIN')):tr('Unlock','Déverrouiller','Fungura','Fungua');
      actions.append(cancel,submit);card.appendChild(actions);overlay.appendChild(card);document.body.appendChild(overlay);
      const finish=value=>{pinDialogOpen=false;overlay.remove();resolve(value)};
      cancel.addEventListener('click',()=>finish(null));
      submit.addEventListener('click',()=>{
        if(browserMode?pin.value.length<12:! /^[0-9]{4}$/.test(pin.value)){status.textContent=browserMode?tr('Use at least 12 characters for your browser offline passphrase.','Utilisez au moins 12 caractères pour votre phrase secrète hors ligne.','Koresha nibura inyuguti 12 mu ijambo ry’ibanga rya browser.','Tumia angalau herufi 12 kwa kauli ya siri ya kivinjari.'):tr('Enter exactly four digits.','Saisissez exactement quatre chiffres.','Andika imibare ine neza.','Weka tarakimu nne kamili.');pin.focus();return}
        if(setup&&confirmPin.value!==pin.value){status.textContent=browserMode?tr('The passphrases do not match.','Les phrases secrètes ne correspondent pas.','Amagambo y’ibanga ntahuye.','Kauli za siri hazilingani.'):tr('The PINs do not match.','Les codes PIN ne correspondent pas.','PIN ntizihuye.','PIN hazilingani.');confirmPin.focus();return}
        finish(pin.value);
      });
      overlay.addEventListener('keydown',event=>{if(event.key==='Enter')submit.click();if(event.key==='Escape')finish(null)});
      pin.focus();
    });
  }
  function ensureUnlockButton(){
    const panel=document.getElementById('signinPanel'),signIn=document.getElementById('authSignInBtn');
    if(!panel||!signIn)return;
    let button=document.getElementById('aibosxOfflinePinButton');
    if(!button){
      button=document.createElement('button');button.id='aibosxOfflinePinButton';button.type='button';
      button.className='btn secondary';button.style.cssText='width:100%;margin-top:9px';
      button.textContent=bridge()?.isBrowserVault?tr('Unlock with browser passphrase','Déverrouiller avec la phrase secrète du navigateur','Fungura ukoresheje ijambo ry’ibanga rya browser','Fungua kwa kauli ya siri ya kivinjari'):tr('Unlock with offline PIN','Déverrouiller avec le PIN hors ligne','Fungura ukoresheje PIN yo kuri offline','Fungua kwa PIN ya nje ya mtandao');
      signIn.insertAdjacentElement('afterend',button);
      button.addEventListener('click',unlockWithPin);
    }
    const profile=readProfile();
    button.style.display=profile&&profile.userId&&profile.merchantId?'block':'none';
  }
  async function unlockWithPin(){
    if(typeof sheriIsActuallyOffline==='function'&&!sheriIsActuallyOffline()){
      if(typeof setAuthStatus==='function')setAuthStatus(tr('You are connected. Use your normal account sign-in.','Vous êtes connecté. Utilisez votre connexion habituelle.','Ufite internet. Koresha uburyo busanzwe bwo kwinjira.','Umeunganishwa. Tumia njia ya kawaida ya kuingia.'),true);
      return;
    }
    const profile=readProfile();
    if(!profile||!profile.userId||!profile.merchantId)return;
    const pin=await showPinDialog('unlock');if(!pin)return;
    let valid=false;
    try{const b=bridge();valid=await b?.verifyOfflinePin?.(...(b?.isBrowserVault?[pin,profile.userId,profile.merchantId,sheriDeviceIdentity().id]:[pin,profile.userId,profile.merchantId]))===true}catch(_){}
    if(!valid){
      if(typeof setAuthStatus==='function')setAuthStatus((bridge()?.isBrowserVault?tr('The passphrase is incorrect or the browser vault is temporarily locked.','La phrase secrète est incorrecte ou le coffre du navigateur est temporairement verrouillé.','Ijambo ry’ibanga si ryo cyangwa ububiko bwa browser bwafunzwe by’agateganyo.','Kauli ya siri si sahihi au hifadhi ya kivinjari imefungwa kwa muda.'):tr('The PIN is incorrect, locked, or expired. Try again later or reconnect to sign in.','Le PIN est incorrect, verrouillé ou expiré. Réessayez plus tard ou reconnectez-vous.','PIN si yo, ifunze cyangwa yarangiye. Ongera ugerageze nyuma cyangwa uhuze na internet.','PIN si sahihi, imefungwa au muda wake umeisha. Jaribu tena baadaye au unganisha intaneti.')),true);
      return;
    }
    let savedSession=null;
    try{const raw=await bridge()?.getOfflineSession?.();savedSession=raw?JSON.parse(raw):null}catch(_){}
    window.__SHERI_OFFLINE_SESSION_TOKENS=savedSession?.accessToken&&savedSession?.refreshToken?savedSession:null;
    window.__SHERI_OFFLINE_PIN_PROFILE=profile;
    try{
      await sheriOpenLocalDb();
      const device=sheriDeviceIdentity();
      const snapshot=await sheriGet('meta','offline_snapshot:'+profile.merchantId).catch(()=>null);
      if(!snapshot||snapshot.version!==1||snapshot.user_id!==profile.userId||snapshot.device_id!==device.id)throw new Error('This phone no longer has a complete authorized offline snapshot for this account.');
      const cached=await sheriGet('merchants',profile.merchantId);
      const belongs=cached&&(cached.user_id===profile.userId||cached.local_user_id===profile.userId||cached.membership?.user_id===profile.userId);
      if(!belongs)throw new Error('This phone no longer has the saved workspace for this account.');
      const loaded=await sheriLoadLocalSnapshot(profile.merchantId);
      if(!loaded||!state.merchant||!merchantProfileComplete(state.merchant))throw new Error('The saved business workspace is incomplete on this phone.');
      sheriAccountingBaseReady=Array.isArray(state.accounts)&&Array.isArray(state.journalEntries)&&Array.isArray(state.journalLines);
      state.currentMembership=cached.membership||null;
      session={user:{id:profile.userId},access_token:null,offlinePinUnlock:true};
      window.__SHERI_OFFLINE_PIN_SESSION=true;
      sheriAuthBootstrapDoneUserId=profile.userId;
      document.getElementById('authScreen').style.display='none';
      document.getElementById('onboardingScreen').style.display='none';
      document.getElementById('appRoot').style.display='';
      render();
      sheriSetConnectivity('offline',tr('Unlocked with your offline PIN. Sign in online to verify your account and sync pending changes.','Déverrouillé avec votre PIN hors ligne. Connectez-vous en ligne pour vérifier votre compte et synchroniser les opérations en attente.','Byafunguwe na PIN yo kuri offline. Injira ukoresheje internet kugira ngo wemeze konti no kohereza ibikorwa bitegereje.','Imefunguliwa kwa PIN ya nje ya mtandao. Ingia ukiwa mtandaoni ili kuthibitisha akaunti na kusawazisha miamala inayosubiri.'));
      const notice=document.getElementById('shericeriNotice');
      if(notice)notice.textContent=window.__SHERI_OFFLINE_SESSION_TOKENS?tr('Offline PIN access is active. Your saved data is available. When internet returns, AIBOSX will verify this device session and resume synchronization.','L’accès par PIN hors ligne est actif. Vos données enregistrées sont disponibles. Au retour d’Internet, AIBOSX vérifiera cette session de l’appareil et reprendra la synchronisation.','PIN yo kuri offline irakora. Amakuru wabikije arahari. Internet igarutse, AIBOSX izongera kugenzura iki gikoresho ihite ikomeza kohereza amakuru.','Ufikiaji wa PIN ya nje ya mtandao unatumika. Data yako iliyohifadhiwa inapatikana. Intaneti ikirudi, AIBOSX itathibitisha kipindi hiki cha kifaa na kuendelea kusawazisha.'):tr('Offline PIN access is active. Your saved data is available. Reconnect and sign in with your account password to resume synchronization.','L’accès par PIN hors ligne est actif. Vos données enregistrées sont disponibles. Reconnectez-vous avec votre mot de passe pour reprendre la synchronisation.','PIN yo kuri offline irakora. Amakuru wabikije arahari. Huza na internet wongere winjire ukoresheje ijambo ry’ibanga kugira ngo ukomeze kohereza amakuru.','Ufikiaji wa PIN ya nje ya mtandao unatumika. Data yako iliyohifadhiwa inapatikana. Unganisha intaneti na uingie kwa nenosiri ili kuendelea kusawazisha.');
    }catch(error){
      console.warn('[AIBOSX offline PIN unlock]',error);
      if(typeof setAuthStatus==='function')setAuthStatus(error.message||tr('The saved workspace could not be unlocked.','L’espace enregistré n’a pas pu être déverrouillé.','Ububiko bwabitswe ntibwashoboye gufungurwa.','Eneo lililohifadhiwa halikuweza kufunguliwa.'),true);
    }
  }
  window.__AIBOSX_BROWSER_UNLOCK_VAULT=async function(){
    if(!bridge()?.isBrowserVault)return false;
    const profile=readProfile();if(!profile?.userId||!profile?.merchantId)return false;
    const passphrase=await showPinDialog('unlock');if(!passphrase)return false;
    try{return await bridge().verifyOfflinePin(passphrase,profile.userId,profile.merchantId,sheriDeviceIdentity().id)===true}catch(_){return false}
  };
  async function changeOfflinePin(){
    if(!navigator.onLine||!session?.access_token||!session?.user?.id||!state.merchant?.id){
      if(typeof sheriToast==='function')sheriToast(tr('Connect and sign in normally before changing your offline PIN.','Connectez-vous normalement avant de modifier votre PIN hors ligne.','Huza na internet winjire bisanzwe mbere yo guhindura PIN yo kuri offline.','Unganisha intaneti na uingie kawaida kabla ya kubadilisha PIN yako ya nje ya mtandao.'),'error');
      return;
    }
    if(bridge()?.isBrowserVault&&readProfile()&&!(await sheriAuthorizeOfflineVault())){if(typeof sheriToast==='function')sheriToast(tr('Unlock your current browser vault before changing its passphrase.','Déverrouillez le coffre actuel du navigateur avant de modifier sa phrase secrète.','Fungura ububiko bwa browser mbere yo guhindura ijambo ry’ibanga.','Fungua hifadhi ya kivinjari kabla ya kubadilisha kauli ya siri.'),'error');return;}
    const pin=await showPinDialog('setup');if(!pin)return;
    try{
      await sheriSaveSnapshot();await sheriSaveAccountingSnapshot();
      const device=sheriDeviceIdentity();
      await sheriPut('meta','offline_snapshot:'+state.merchant.id,{version:1,merchant_id:state.merchant.id,user_id:session.user.id,device_id:device.id,saved_at:new Date().toISOString()});
      const b=bridge();if(await b?.setOfflinePin?.(...(b?.isBrowserVault?[pin,session.user.id,state.merchant.id,sheriDeviceIdentity().id]:[pin,session.user.id,state.merchant.id]))!==true)throw new Error(tr('The offline PIN could not be updated securely.','Le PIN hors ligne n’a pas pu être mis à jour de manière sécurisée.','PIN yo kuri offline ntiyabashije kuvugururwa mu mutekano.','PIN ya nje ya mtandao haikuweza kusasishwa kwa usalama.'));
      await bridge()?.storeOfflineSession?.(...(bridge()?.isBrowserVault?[session.access_token,session.refresh_token,session.user.id,state.merchant.id,sheriDeviceIdentity().id]:[session.access_token,session.refresh_token,session.user.id,state.merchant.id]));
      ensureUnlockButton();
      if(typeof sheriToast==='function')sheriToast(bridge()?.isBrowserVault?tr('Browser offline passphrase updated.','Phrase secrète hors ligne du navigateur mise à jour.','Ijambo ry’ibanga rya browser rivuguruwe.','Kauli ya siri ya kivinjari imesasishwa.'):tr('Your four-digit offline PIN has been updated.','Votre PIN hors ligne à quatre chiffres a été mis à jour.','PIN yawe y’imibare ine yo kuri offline yavuguruwe.','PIN yako ya tarakimu nne ya nje ya mtandao imesasishwa.'));
    }catch(error){if(typeof sheriToast==='function')sheriToast(error.message||'Offline PIN update failed.','error')}
  }
  function ensureSettingsPinButton(){
    const settings=document.getElementById('settings');
    if(!settings||!bridge()?.setOfflinePin)return;
    let card=document.getElementById('aibosxOfflinePinSettings');
    if(!card){
      card=document.createElement('div');card.id='aibosxOfflinePinSettings';card.className='card section';
      const heading=document.createElement('h2');heading.textContent=tr('Offline access','Accès hors ligne','Kwinjira udafite internet','Ufikiaji wa nje ya mtandao');
      const description=document.createElement('p');description.className='sub';description.textContent=bridge()?.isBrowserVault?tr('Change the browser offline passphrase (12 characters minimum). It is not hardware-backed like the Android Keystore.','Modifiez la phrase secrète hors ligne du navigateur (12 caractères minimum). Elle n’est pas protégée par matériel comme Android Keystore.','Hindura ijambo ry’ibanga rya browser (nibura inyuguti 12). Ntirifite umutekano w’ibikoresho nka Android Keystore.','Badilisha kauli ya siri ya kivinjari (angalau herufi 12). Haina ulinzi wa maunzi kama Android Keystore.'):tr('Change the four-digit PIN used to unlock this previously authorized business on this phone.','Modifiez le code PIN à quatre chiffres utilisé pour déverrouiller cette entreprise déjà autorisée sur ce téléphone.','Hindura PIN y’imibare ine ikoreshwa mu gufungura ubucuruzi bwemejwe kuri iyi telefoni.','Badilisha PIN ya tarakimu nne inayotumika kufungua biashara hii iliyoidhinishwa kwenye simu hii.');
      const button=document.createElement('button');button.id='aibosxChangeOfflinePin';button.type='button';button.className='btn secondary';button.textContent=bridge()?.isBrowserVault?tr('Change browser passphrase','Modifier la phrase secrète du navigateur','Hindura ijambo ry’ibanga rya browser','Badilisha kauli ya siri ya kivinjari'):tr('Change offline PIN','Modifier le PIN hors ligne','Hindura PIN yo kuri offline','Badilisha PIN ya nje ya mtandao');
      button.addEventListener('click',changeOfflinePin);
      card.append(heading,description,button);settings.appendChild(card);
    }
    const button=document.getElementById('aibosxChangeOfflinePin');
    if(button)button.style.display=session?.access_token&&navigator.onLine&&!window.__SHERI_OFFLINE_PIN_SESSION?'inline-flex':'none';
  }
  async function maybeOfferPinSetup(){
    if(!bridge()?.setOfflinePin||!session?.user?.id||!state.merchant?.id||!navigator.onLine||window.__SHERI_OFFLINE_PIN_PROMPTED)return;
    const existing=readProfile();
    if(existing&&existing.userId===session.user.id&&existing.merchantId===state.merchant.id){ensureSettingsPinButton();return;}
    window.__SHERI_OFFLINE_PIN_PROMPTED=true;
    const pin=await showPinDialog('setup');if(!pin)return;
    try{
      await sheriSaveSnapshot();
      await sheriSaveAccountingSnapshot();
      const device=sheriDeviceIdentity();
      await sheriPut('meta','offline_snapshot:'+state.merchant.id,{version:1,merchant_id:state.merchant.id,user_id:session.user.id,device_id:device.id,saved_at:new Date().toISOString()});
      const b=bridge();const saved=await b.setOfflinePin(...(b.isBrowserVault?[pin,session.user.id,state.merchant.id,sheriDeviceIdentity().id]:[pin,session.user.id,state.merchant.id]))===true;
      if(!saved)throw new Error(tr('The offline PIN could not be saved securely on this phone.','Le PIN hors ligne n’a pas pu être enregistré de manière sécurisée sur ce téléphone.','PIN yo kuri offline ntiyabashije kubikwa mu buryo bwizewe kuri iyi telefoni.','PIN ya nje ya mtandao haikuweza kuhifadhiwa kwa usalama kwenye simu hii.'));
      window.__SHERI_OFFLINE_SESSION_BACKUP_READY=!!(session.access_token&&session.refresh_token&&await bridge().storeOfflineSession?.(...(bridge()?.isBrowserVault?[session.access_token,session.refresh_token,session.user.id,state.merchant.id,sheriDeviceIdentity().id]:[session.access_token,session.refresh_token,session.user.id,state.merchant.id]))===true);
      window.__AIBOSX_ENSURE_OFFLINE_PIN_BUTTON=ensureUnlockButton;
  ensureUnlockButton();ensureSettingsPinButton();
      if(typeof sheriToast==='function')sheriToast(bridge()?.isBrowserVault?tr('Browser offline passphrase enabled.','Phrase secrète hors ligne du navigateur activée.','Ijambo ry’ibanga rya browser ryashyizweho.','Kauli ya siri ya kivinjari imewezeshwa.'):tr('Four-digit offline PIN enabled for this phone.','PIN hors ligne à quatre chiffres activé pour ce téléphone.','PIN y’imibare ine yo kuri offline yashyizweho kuri iyi telefoni.','PIN ya tarakimu nne ya nje ya mtandao imewezeshwa kwa simu hii.'));
    }catch(error){
      console.warn('[AIBOSX offline PIN setup]',error);
      if(typeof sheriToast==='function')sheriToast(error.message||'Offline PIN setup failed.','error');
    }
  }
  // An asynchronous bootstrap callback must never recreate the legacy no-PIN
  // offline authorization after an explicit logout has cleared it.
  if(typeof sheriRememberOfflineAuthorization==='function'){
    const originalRememberOfflineAuthorization=sheriRememberOfflineAuthorization;
    sheriRememberOfflineAuthorization=function(userId,merchantId){
      if(window.__SHERI_EXPLICIT_SIGNOUT_IN_PROGRESS||!session?.access_token||session?.user?.id!==userId||state.merchant?.id!==merchantId)return false;
      return originalRememberOfflineAuthorization.apply(this,arguments);
    };
  }
  // Preserve the last verified session only as Android-Keystore encrypted data.
  // It can be released after PIN verification, then revalidated with Supabase on reconnect.
  if(typeof signOut==='function'){
    const originalSignOut=signOut;
    signOut=async function(){
      window.__SHERI_EXPLICIT_SIGNOUT_IN_PROGRESS=true;
      try{
        if(!window.__SHERI_OFFLINE_PIN_SESSION&&session?.access_token&&session?.refresh_token&&session?.user?.id&&state.merchant?.id){
          await bridge()?.storeOfflineSession?.(...(bridge()?.isBrowserVault?[session.access_token,session.refresh_token,session.user.id,state.merchant.id,sheriDeviceIdentity().id]:[session.access_token,session.refresh_token,session.user.id,state.merchant.id]));
        }
      }catch(error){console.warn('[AIBOSX offline session] secure token backup failed',error)}
      try{return await originalSignOut.apply(this,arguments)}
      finally{window.__SHERI_EXPLICIT_SIGNOUT_IN_PROGRESS=false}
    };
  }
  // Never run server synchronization or server refresh while this is a PIN-only
  // offline session. The user must be revalidated before synchronization resumes.
  if(typeof sheriSyncOutbox==='function'){
    const originalSync=sheriSyncOutbox;
    sheriSyncOutbox=async function(){if(window.__SHERI_OFFLINE_PIN_SESSION)return false;return originalSync.apply(this,arguments)};
  }
  if(typeof loadAll==='function'){
    const originalLoadAll=loadAll;
    loadAll=async function(){
      if(window.__SHERI_OFFLINE_PIN_SESSION){
        if(state.merchant?.id){await sheriLoadLocalSnapshot(state.merchant.id);await sheriLoadAccountingSnapshot(state.merchant.id);render()}
        return false;
      }
      return originalLoadAll.apply(this,arguments);
    };
  }
  if(typeof sheriServerHeartbeat==='function'){
    const originalHeartbeat=sheriServerHeartbeat;
    sheriServerHeartbeat=function(){
      if(window.__SHERI_OFFLINE_PIN_SESSION)return false;
      return originalHeartbeat.apply(this,arguments);
    };
  }
  if(typeof onAuthed==='function'&&typeof loadAll==='function'){
    const originalOnAuthed=onAuthed;
    onAuthed=async function(sess){
      if(sess?.user&&!sess.offlinePinUnlock&&navigator.onLine)window.__SHERI_OFFLINE_PIN_SETUP_PENDING=true;
      const result=await originalOnAuthed.apply(this,arguments);
      ensureSettingsPinButton();
      try{
        if(sess?.user&&navigator.onLine&&session?.access_token&&session?.refresh_token&&state.merchant?.id){
          await bridge()?.storeOfflineSession?.(...(bridge()?.isBrowserVault?[session.access_token,session.refresh_token,session.user.id,state.merchant.id,sheriDeviceIdentity().id]:[session.access_token,session.refresh_token,session.user.id,state.merchant.id]));
        }
      }catch(error){console.warn('[AIBOSX offline session] secure token refresh backup failed',error)}
      return result;
    };
    const wrappedLoadAll=loadAll;
    loadAll=async function(){
      const result=await wrappedLoadAll.apply(this,arguments);
      if(window.__SHERI_OFFLINE_PIN_SETUP_PENDING&&navigator.onLine&&session?.user?.id&&state.merchant?.id){
        window.__SHERI_OFFLINE_PIN_SETUP_PENDING=false;
        await maybeOfferPinSetup();
      }
      return result;
    };
  }
  async function restoreVerifiedSessionOnReconnect(){
    const tokens=window.__SHERI_OFFLINE_SESSION_TOKENS;
    const profile=window.__SHERI_OFFLINE_PIN_PROFILE;
    if(!tokens?.accessToken||!tokens?.refreshToken||!profile?.userId||!profile?.merchantId){
      const message=tr('Internet is back. Sign in with your account password to verify access and synchronize pending transactions.','La connexion est rétablie. Connectez-vous avec votre mot de passe pour vérifier l’accès et synchroniser les opérations en attente.','Internet yagarutse. Injira ukoresheje ijambo ry’ibanga kugira ngo wemeze uburenganzira no kohereza ibikorwa bitegereje.','Intaneti imerudi. Ingia kwa nenosiri ili kuthibitisha ufikiaji na kusawazisha miamala inayosubiri.');
      sheriSetConnectivity('degraded',message);
      const notice=document.getElementById('shericeriNotice');if(notice)notice.textContent=message;
      return;
    }
    try{
      if(!window.supabase?.createClient){
        const sources=['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2','https://unpkg.com/@supabase/supabase-js@2'];
        let loaded=false;
        for(const src of sources){
          try{
            await new Promise((resolve,reject)=>{
              const script=document.createElement('script');
              const timer=setTimeout(()=>reject(new Error('Supabase library load timed out')),9000);
              script.src=src;script.async=true;script.onload=()=>{clearTimeout(timer);resolve(true)};
              script.onerror=()=>{clearTimeout(timer);reject(new Error('Supabase library could not be loaded'))};
              document.head.appendChild(script);
            });
            if(window.supabase?.createClient){loaded=true;break}
          }catch(_){}
        }
        if(!loaded)throw new Error('Supabase authentication library is unavailable.');
      }
      window.__SHERI_SUPABASE_READY=Promise.resolve(true);
      const client=await sheriInitSupabase();
      if(!window.__SHERI_OFFLINE_PIN_AUTH_LISTENER_BOUND){
        client.auth.onAuthStateChange(async (event,authSession)=>{
          if(authSession){
            session=authSession;
            if(event==='TOKEN_REFRESHED'&&state.merchant?.id&&authSession.refresh_token){
              await bridge()?.storeOfflineSession?.(...(bridge()?.isBrowserVault?[authSession.access_token,authSession.refresh_token,authSession.user.id,state.merchant.id,sheriDeviceIdentity().id]:[authSession.access_token,authSession.refresh_token,authSession.user.id,state.merchant.id]));
            }
          }
          if(event==='SIGNED_IN'&&authSession)onAuthed(authSession);
          if(event==='SIGNED_OUT'&&navigator.onLine){session=null;showSignIn()}
        });
        window.__SHERI_OFFLINE_PIN_AUTH_LISTENER_BOUND=true;
      }
      // Clear the PIN-only marker before Supabase emits SIGNED_IN so the full
      // online membership/device verification path runs instead of the local shortcut.
      window.__SHERI_OFFLINE_PIN_SESSION=false;
      sheriAuthBootstrapDoneUserId=null;
      session=null;
      const result=await client.auth.setSession({access_token:tokens.accessToken,refresh_token:tokens.refreshToken});
      if(result.error||!result.data?.session)throw result.error||new Error('The saved session could not be restored.');
      await onAuthed(result.data.session);
      if(session?.access_token){
        window.__SHERI_OFFLINE_SESSION_TOKENS=null;
        const notice=document.getElementById('shericeriNotice');if(notice)notice.textContent=tr('Connection restored. Your account was verified and pending transactions are synchronizing.','Connexion rétablie. Votre compte a été vérifié et les opérations en attente sont synchronisées.','Internet yagarutse. Konti yawe yemejwe kandi ibikorwa bitegereje biri koherezwa.','Muunganisho umereje. Akaunti yako imethibitishwa na miamala inayosubiri inasawazishwa.');
      }
    }catch(error){
      console.warn('[AIBOSX offline session] reconnect verification failed',error);
      // A server rejection must not silently turn into an authenticated session.
      if(window.__SHERI_OFFLINE_PIN_PROFILE&&state.merchant){
        window.__SHERI_OFFLINE_PIN_SESSION=true;
        session={user:{id:window.__SHERI_OFFLINE_PIN_PROFILE.userId},access_token:null,offlinePinUnlock:true};
        sheriAuthBootstrapDoneUserId=window.__SHERI_OFFLINE_PIN_PROFILE.userId;
      }
      const message=tr('Saved-session verification failed. Your local data remains available; sign in with your account password to resume synchronization.','La vérification de la session enregistrée a échoué. Vos données locales restent disponibles ; connectez-vous avec votre mot de passe pour reprendre la synchronisation.','Kugenzura session yabitswe byanze. Amakuru ari kuri telefoni aracyahari; injira ukoresheje ijambo ry’ibanga kugira ngo ukomeze kohereza amakuru.','Uthibitishaji wa kipindi kilichohifadhiwa umeshindwa. Data yako ya ndani bado inapatikana; ingia kwa nenosiri ili kuendelea kusawazisha.');
      sheriSetConnectivity('degraded',message);
      const notice=document.getElementById('shericeriNotice');if(notice)notice.textContent=message;
    }
  }
  window.addEventListener('online',()=>{
    if(window.__SHERI_OFFLINE_PIN_SESSION)restoreVerifiedSessionOnReconnect();
  });
  window.addEventListener('offline',()=>{
    if(window.__SHERI_OFFLINE_PIN_SESSION)sheriSetConnectivity('offline',tr('Offline PIN access is active.','L’accès par PIN hors ligne est actif.','PIN yo kuri offline irakora.','Ufikiaji wa PIN ya nje ya mtandao unatumika.'));
  });
  window.__AIBOSX_ENSURE_OFFLINE_PIN_BUTTON=ensureUnlockButton;
  ensureUnlockButton();ensureSettingsPinButton();
  window.addEventListener('pageshow',()=>{ensureUnlockButton();ensureSettingsPinButton()});
  // Native Android waits for all app scripts and entry controls, not just first HTML paint.
  window.__AIBOSX_APP_BOOT_READY=true;
  document.dispatchEvent(new Event('aibosx:app-ready'));
})();
