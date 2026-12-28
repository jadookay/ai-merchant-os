
(function(){
  const picker=document.getElementById('aibosLanguageSwitcher');
  const auth=document.getElementById('authScreen');
  const app=document.getElementById('appRoot');
  const main=app?.querySelector('.main');
  const sync=document.getElementById('sheriOfflineBar');
  if(!picker||!auth||!app||!main)return;

  function pinLaptopPickerToItsOwnRow(){
    if(window.innerWidth<651)return;
    const loginVisible=getComputedStyle(auth).display!=='none';
    const appVisible=app.style.display!=='none';
    if(loginVisible||!appVisible)return;

    /* Keep the picker immediately before the sync panel in normal document flow. */
    if(sync&&sync.parentElement===main){
      if(picker.parentElement!==main||picker.nextElementSibling!==sync){
        main.insertBefore(picker,sync);
      }
    }else if(picker.parentElement!==main){
      main.prepend(picker);
    }

    const styles={
      position:'relative',top:'auto',right:'auto',bottom:'auto',left:'auto',
      inset:'auto',transform:'none',display:'flex',alignSelf:'flex-end',
      flex:'0 0 auto',width:'max-content',minWidth:'0',maxWidth:'100%',
      margin:'0 0 10px auto',zIndex:'1',boxSizing:'border-box'
    };
    Object.entries(styles).forEach(([key,value])=>{
      picker.style.setProperty(key.replace(/[A-Z]/g,m=>'-'+m.toLowerCase()),value,'important');
    });
  }

  /* Registered after the legacy locale handler so its fixed-position write cannot win. */
  window.addEventListener('aibos:languagechange',pinLaptopPickerToItsOwnRow);
  window.addEventListener('resize',pinLaptopPickerToItsOwnRow,{passive:true});
  const observer=new MutationObserver(pinLaptopPickerToItsOwnRow);
  observer.observe(auth,{attributes:true,attributeFilter:['style']});
  observer.observe(app,{attributes:true,attributeFilter:['style']});
  pinLaptopPickerToItsOwnRow();
})();
