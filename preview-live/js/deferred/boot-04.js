
/* SHERI AUTH SAFETY NET — deliberately independent of the main application boot. */
(function(){
  const URL='https://hicvgrkltwkqhnioakcg.supabase.co';
  const KEY='sb_publishable_fIWrWaweGHxj1kvZRY7RQA_lR1GP0mk';
  const REDIRECT=window.location.origin+window.location.pathname+window.location.search;
  const authMemory=new Map();
  window.__SHERI_KEEP_LOGGED_IN=true;
  window.__SHERI_AUTH_STORAGE={
    getItem(key){
      const stores=window.__SHERI_KEEP_LOGGED_IN===false?[window.sessionStorage,window.localStorage]:[window.localStorage,window.sessionStorage];
      for(const store of stores){try{const value=store.getItem(key);if(value!==null)return value;}catch(_){}}
      return authMemory.get(key)??null;
    },
    setItem(key,value){
      const keep=window.__SHERI_KEEP_LOGGED_IN!==false;
      const primary=keep?window.localStorage:window.sessionStorage;
      const secondary=keep?window.sessionStorage:window.localStorage;
      try{primary.setItem(key,value);try{secondary.removeItem(key)}catch(_){}return;}catch(_){}
      try{secondary.setItem(key,value);return;}catch(_){}
      authMemory.set(key,String(value));
    },
    removeItem(key){try{window.localStorage.removeItem(key)}catch(_){}try{window.sessionStorage.removeItem(key)}catch(_){}authMemory.delete(key);}
  };
  const rememberControl=document.getElementById('keepMeLoggedIn');
  if(rememberControl){
    rememberControl.checked=true;
    rememberControl.addEventListener('change',()=>{
      const keep=rememberControl.checked;
      window.__SHERI_KEEP_LOGGED_IN=keep;
      // Move any current token to the selected storage scope immediately.
      try{
        const keys=[...new Set([...Object.keys(window.localStorage),...Object.keys(window.sessionStorage)])];
        const key=keys.find(k=>k.startsWith('sb-')&&k.endsWith('-auth-token'));
        if(key){
          const value=window.localStorage.getItem(key)||window.sessionStorage.getItem(key);
          if(value!==null)window.__SHERI_AUTH_STORAGE.setItem(key,value);
        }
      }catch(_){}
    });
  }
  function status(msg,bad){
    const el=document.getElementById('authStatus');
    if(el){el.textContent=msg;el.className='sub auth-status'+(bad?' bad':'');}
  }
  async function client(){
    try{
      if(window.__SHERI_SUPABASE_READY)await Promise.race([
        window.__SHERI_SUPABASE_READY,
        new Promise((_,reject)=>setTimeout(()=>reject(new Error('Authentication library timed out.')),9000))
      ]);
      if(!window.supabase?.createClient)throw new Error('Authentication library did not load.');
      return window.__SHERI_EARLY_CLIENT||(window.__SHERI_EARLY_CLIENT=window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage:window.__SHERI_AUTH_STORAGE}}));
    }catch(e){status(e.message||String(e),true);throw e}
  }
  async function captchaToken(){
    const wrap=document.getElementById('sheriTurnstileWrap'),host=document.getElementById('sheriTurnstile');
    if(wrap)wrap.style.display='block';
    if(!window.turnstile){
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async=true;script.defer=true;
        const t=setTimeout(()=>reject(new Error('Security check could not be loaded.')),8000);
        script.onload=()=>{clearTimeout(t);resolve()};script.onerror=()=>{clearTimeout(t);reject(new Error('Security check could not be loaded.'))};
        document.head.appendChild(script);
      });
    }
    if(!window.turnstile||!host)throw new Error('Security check is unavailable.');
    return await new Promise((resolve,reject)=>{
      let done=false;
      const finish=(fn,v)=>{if(done)return;done=true;fn(v)};
      try{
        const id=window.turnstile.render(host,{
          sitekey:'0x4AAAAAAEu6H87iXa9cExGa',
          theme:'auto',
          callback:t=>finish(resolve,t),
          'error-callback':(code)=>finish(reject,new Error('Cloudflare security check failed'+(code?' (code '+code+')':'')+'. Check that this Turnstile sitekey authorizes this website.')),
          'timeout-callback':()=>finish(reject,new Error('Security check timed out.')),
          'expired-callback':()=>{}
        });
        setTimeout(()=>{try{window.turnstile.reset(id)}catch(_){}},30000);
      }catch(e){finish(reject,e)}
    });
  }
  async function passwordLogin(){
    const email=String(document.getElementById('authEmail')?.value||'').trim().toLowerCase();
    const password=String(document.getElementById('authPassword')?.value||'');
    if(!email||!password)return status('Enter your email and password.',true);
    if(!navigator.onLine)return status('You are offline. Reconnect to sign in.',true);
    const btn=document.getElementById('authSignInBtn');
    if(btn){btn.disabled=true;btn.textContent='Signing in…'}
    status('Signing in…');
    try{
      const c=await client();
      // Try the real password request immediately. If Supabase says CAPTCHA is
      // required, obtain a Turnstile token and retry exactly once.
      let result=await Promise.race([
        c.auth.signInWithPassword({email,password}),
        new Promise((_,reject)=>setTimeout(()=>reject(new Error('Sign-in request timed out.')),12000))
      ]);
      if(result.error && /captcha|turnstile|challenge/i.test(String(result.error.message||''))){
        status('Security verification…');
        const token=await captchaToken();
        result=await Promise.race([
          c.auth.signInWithPassword({email,password,options:{captchaToken:token}}),
          new Promise((_,reject)=>setTimeout(()=>reject(new Error('Verified sign-in request timed out.')),12000))
        ]);
      }
      if(result.error)throw result.error;
      if(result.data?.session){
        status('Signed in. Loading your business…');
        if(typeof window.onAuthed==='function')await window.onAuthed(result.data.session);
      }else status('Authentication completed. Please wait…');
    }catch(e){status(sheriLocalizedErrorMessage(e,'Authentication failed. Check your credentials and connection, then try again.','L’authentification a échoué. Vérifiez vos identifiants et votre connexion, puis réessayez.','Kwinjira byanze. Reba amakuru ukoresha na internet wongere ugerageze.','Uthibitishaji umeshindwa. Kagua taarifa zako na muunganisho kisha ujaribu tena.'),true)}
    finally{if(btn){btn.disabled=false;btn.textContent='Sign in'}}
  }
  async function googleLogin(){
    if(!navigator.onLine)return status('Social sign-in requires internet.',true);
    const buttons=[document.getElementById('authGoogleBtn'),document.getElementById('authGoogleBtn2')].filter(Boolean);
    buttons.forEach(b=>{b.disabled=true;b.textContent='Opening Google…'});
    status('Opening Google sign-in…');
    try{
      const c=await client();
      const oauth=await Promise.race([
        c.auth.signInWithOAuth({provider:'google',options:{redirectTo:REDIRECT,scopes:'openid email profile'}}),
        new Promise((_,reject)=>setTimeout(()=>reject(new Error('Google sign-in request timed out.')),12000))
      ]);
      if(oauth?.error)throw oauth.error;
      // supabase-js normally redirects automatically in the browser. If a
      // browser/webview returns the OAuth URL instead, explicitly navigate to it.
      if(oauth?.data?.url)location.assign(oauth.data.url);
    }catch(e){
      status(sheriLocalizedErrorMessage(e,'Google sign-in could not be started. Please try again.','La connexion Google n’a pas pu démarrer. Veuillez réessayer.','Kwinjira ukoresheje Google ntibyatangira. Ongera ugerageze.','Kuingia kwa Google hakukuweza kuanza. Tafadhali jaribu tena.'),true);
      buttons.forEach(b=>{b.disabled=false;b.textContent='G  Google'});
    }
  }
  window.__SHERI_EARLY_AUTH={passwordLogin,googleLogin};
  // Do not turn unrelated CDN/resource parse errors into a misleading
  // authentication error. Auth actions below report their own failures.
  window.addEventListener('unhandledrejection',e=>{
    const msg=String(e?.reason?.message||e?.reason||'Unexpected authentication error');
    console.error('[Shericeri early auth rejection]',msg);
  });
  const bind=()=>{
    const signIn=document.getElementById('authSignInBtn');
    const google1=document.getElementById('authGoogleBtn');
    const google2=document.getElementById('authGoogleBtn2');
    // Resolve the application handler at click time, not at DOMContentLoaded.
    // This avoids capturing the fallback merely because the main app script
    // has not finished registering its auth functions yet.
    if(signIn&&!signIn.dataset.sheriAuthBound){
      signIn.dataset.sheriAuthBound='1';
      signIn.addEventListener('click',async event=>{
        event.preventDefault();
        try{
          const handler=window.handleSignIn;
          if(typeof handler==='function')await handler();
          else await passwordLogin();
        }catch(error){
          status('Sign-in could not be completed. Check your details and try again.',true);
        }
      });
    }
    if(google1&&!google1.dataset.sheriAuthBound){
      google1.dataset.sheriAuthBound='1';
      google1.addEventListener('click',()=>typeof window.signInOAuth==='function'?window.signInOAuth('google'):googleLogin());
    }
    if(google2&&!google2.dataset.sheriAuthBound){
      google2.dataset.sheriAuthBound='1';
      google2.addEventListener('click',()=>typeof window.signInOAuth==='function'?window.signInOAuth('google'):googleLogin());
    }
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();
