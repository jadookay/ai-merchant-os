
(function(){
 const hero=document.getElementById('sheriHero');
 if(!hero||window.__aibosSheriLocaleHeroGuardV42)return;
 window.__aibosSheriLocaleHeroGuardV42=true;
 function closeHeroOnLocaleChange(){
  hero.classList.remove('active','show-img','listening');
  hero.setAttribute('aria-hidden','true');
 }
 closeHeroOnLocaleChange();
 window.addEventListener('aibos:languagechange',closeHeroOnLocaleChange);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&!window.shericeriActive)closeHeroOnLocaleChange()});
})();
