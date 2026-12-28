
(function(){
 const nav=document.querySelector('#appRoot .side .nav');
 const picker=document.getElementById('aibosLanguageSwitcher');
 function constrainNavPortrait(){
  const item=nav?.querySelector('[data-nav-shericeri="1"]');
  if(item){
   item.querySelectorAll('img').forEach(img=>{
    img.removeAttribute('width');img.removeAttribute('height');
    for(const [k,v] of Object.entries({display:'inline-block',position:'relative',width:'26px',height:'26px',minWidth:'26px',minHeight:'26px',maxWidth:'26px',maxHeight:'26px',objectFit:'cover',borderRadius:'50%',flex:'0 0 26px'}))img.style.setProperty(k.replace(/[A-Z]/g,m=>'-'+m.toLowerCase()),v,'important');
   });
   item.querySelectorAll('.sheri-thumb').forEach(w=>{
    for(const [k,v] of Object.entries({display:'inline-block',position:'relative',width:'26px',height:'26px',minWidth:'26px',minHeight:'26px',maxWidth:'26px',maxHeight:'26px',overflow:'hidden',borderRadius:'50%',flex:'0 0 26px'}))w.style.setProperty(k.replace(/[A-Z]/g,m=>'-'+m.toLowerCase()),v,'important');
   });
  }
 }
 function compactLanguageSelector(){
  if(!picker)return;
  const auth=document.getElementById('authScreen');
  const authVisible=!!auth&&getComputedStyle(auth).display!=='none';
  const set=(values)=>Object.entries(values).forEach(([k,v])=>picker.style.setProperty(k.replace(/[A-Z]/g,m=>'-'+m.toLowerCase()),v,'important'));
  const select=picker.querySelector('select');
  if(authVisible){
    const heading=auth.querySelector('.auth-heading-row');
    if(heading&&picker.parentElement!==heading)heading.appendChild(picker);
    set({position:'static',top:'auto',right:'auto',left:'auto',bottom:'auto',inset:'auto',transform:'none',width:'max-content',minWidth:'0',maxWidth:'46%',height:'auto',display:'inline-flex',margin:'0',zIndex:'2',boxSizing:'border-box'});
    if(select){select.style.setProperty('width','auto','important');select.style.setProperty('min-width','0','important');select.style.setProperty('max-width','100%','important')}
    return;
  }
  set({position:'fixed',top:'10px',right:'12px',left:'auto',bottom:'auto',inset:'10px 12px auto auto',transform:'none',width:'max-content',minWidth:'0',maxWidth:'calc(100vw - 260px)',height:'auto',display:'inline-flex',margin:'0',zIndex:'1400',boxSizing:'border-box'});
  if(select){select.style.setProperty('width','auto','important');select.style.setProperty('min-width','132px','important')}
  if(window.innerWidth<=650){set({position:'static',top:'auto',right:'auto',left:'auto',bottom:'auto',inset:'auto',margin:'8px auto 2px',maxWidth:'calc(100% - 16px)'})}
 }
 constrainNavPortrait();compactLanguageSelector();
 if(nav)new MutationObserver(constrainNavPortrait).observe(nav,{subtree:true,childList:true});
 window.addEventListener('resize',compactLanguageSelector,{passive:true});
 window.addEventListener('aibos:languagechange',()=>{constrainNavPortrait();compactLanguageSelector()});
})();
