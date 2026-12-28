
/* Non-blocking Supabase loader with CDN fallback.
   A stalled CDN must never prevent the login screen from rendering. */
(function(){
  const sources=[
    'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',
    'https://unpkg.com/@supabase/supabase-js@2'
  ];
  window.__SHERI_SUPABASE_READY=(async function(){
    if(window.supabase?.createClient)return true;
    const attempts=sources.map(src=>new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      let settled=false;
      const finish=(fn,value)=>{if(settled)return;settled=true;clearTimeout(timer);fn(value)};
      const timer=setTimeout(()=>finish(reject,new Error('Supabase CDN timeout: '+src)),7000);
      script.src=src;script.async=true;script.defer=true;
      script.onload=()=>window.supabase?.createClient
        ?finish(resolve,true)
        :finish(reject,new Error('Supabase library did not initialize: '+src));
      script.onerror=()=>finish(reject,new Error('Supabase CDN load failed: '+src));
      document.head.appendChild(script);
    }));
    try{await Promise.any(attempts);return true}
    catch(_){throw new Error('Supabase authentication library could not be loaded from either CDN.')}
  })();
})();
