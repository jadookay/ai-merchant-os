
(function(){
  const picker=document.getElementById('aibosLanguageSwitcher');
  const appRoot=document.getElementById('appRoot');
  const auth=document.getElementById('authScreen');
  const authCard=auth?.querySelector('.auth-card');
  const side=appRoot?.querySelector('.side');
  const nav=side?.querySelector('.nav');
  const main=appRoot?.querySelector('.main');
  const syncBar=document.getElementById('sheriOfflineBar');
  const onboarding=document.getElementById('onboardingScreen');
  const placeLanguagePicker=()=>{
    if(!picker)return;
    const setPosition=(values)=>Object.entries(values).forEach(([key,value])=>picker.style.setProperty(key,value,'important'));
    const loginVisible=!!auth&&getComputedStyle(auth).display!=='none';
    const signedIn=!!appRoot&&appRoot.style.display!=='none';
    const onboardingVisible=!!onboarding&&getComputedStyle(onboarding).display!=='none';
    document.body.classList.toggle('aibos-auth-visible',loginVisible);
    if(loginVisible&&authCard){
      let heading=authCard.querySelector('.auth-heading-row');
      const title=document.getElementById('authTitle');
      if(!heading&&title){
        heading=document.createElement('div');
        heading.className='auth-heading-row';
        authCard.insertBefore(heading,title);
        heading.appendChild(title);
      }
      if(heading&&picker.parentElement!==heading)heading.appendChild(picker);
      setPosition({position:'static',top:'auto',right:'auto',bottom:'auto',left:'auto',inset:'auto',transform:'none',width:'max-content',maxWidth:'48%',margin:'0',zIndex:'1'});
    }else if(signedIn&&main){
      if(syncBar&&syncBar.parentElement===main){
        if(picker.parentElement!==main||picker.nextElementSibling!==syncBar)main.insertBefore(picker,syncBar);
      }else if(picker.parentElement!==main)main.prepend(picker);
      setPosition({position:'relative',top:'auto',right:'auto',bottom:'auto',left:'auto',inset:'auto',transform:'none',width:'max-content',maxWidth:'100%',margin:'0 0 10px auto',zIndex:'1'});
    }else if(onboardingVisible){
      const card=onboarding.querySelector('.onboard-card');
      if(card&&picker.parentElement!==card)card.appendChild(picker);
    }
  };
  placeLanguagePicker();
  window.addEventListener('resize',placeLanguagePicker,{passive:true});
  if(typeof MutationObserver!=='undefined'){
    const observer=new MutationObserver(placeLanguagePicker);
    if(appRoot)observer.observe(appRoot,{attributes:true,attributeFilter:['style']});
    if(auth)observer.observe(auth,{attributes:true,attributeFilter:['style']});
  }
  const teamEmail=document.getElementById('teamEmail');
  if(teamEmail)teamEmail.addEventListener('input',()=>teamEmail.removeAttribute('aria-invalid'));
  const originalCreate=window.createTeamMember;
  if(typeof originalCreate==='function'&&!originalCreate.__emailFlagWrapped){
    const wrapped=async function(){
      const field=document.getElementById('teamEmail');
      if(field)field.removeAttribute('aria-invalid');
      await originalCreate.apply(this,arguments);
      const status=document.getElementById('teamStatus');
      if(field&&/email.*already|already.*email|email.*registered/i.test(status?.textContent||''))field.setAttribute('aria-invalid','true');
    };
    wrapped.__emailFlagWrapped=true;window.createTeamMember=wrapped;
  }
})();
