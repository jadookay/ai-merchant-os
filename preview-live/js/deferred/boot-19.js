
(function(){
 'use strict';
 const app=document.getElementById('appRoot'),side=app?.querySelector('.side'),nav=side?.querySelector('.nav');
 const main=app?.querySelector('.main'),picker=document.getElementById('aibosLanguageSwitcher');
 const sync=document.getElementById('sheriOfflineBar'),auth=document.getElementById('authScreen');
 if(!app||!side||!nav||!main)return;
 const order=['dashboard','sales','inventory','businessOS','settings'];
 const labels={en:['Home','Sell','Stock','AIBOS Command Center','Settings','Shericeri'],rw:['Ahabanza','Gurisha','Ibicuruzwa','Igenzura ry’ubucuruzi','Igenamiterere','Shericeri'],fr:['Accueil','Vendre','Stock','Centre de gestion AIBOS','Paramètres','Shericeri']},icons=['⌂','＋','▦','◈','⚙',''];
 function paint(lang){
  const code=String(lang||'en').toLowerCase(),key=code.startsWith('fr')?'fr':(code.startsWith('rw')||code.startsWith('ki'))?'rw':'en',names=labels[key];
  order.forEach((id,i)=>{const b=nav.querySelector(':scope > button[data-view="'+id+'"]');if(b){const label=icons[i]+' '+names[i];if(b.textContent!==label)b.textContent=label;b.setAttribute('aria-label',names[i])}});
  const s=nav.querySelector(':scope > button[data-nav-shericeri="1"]');
  if(s){const node=Array.from(s.childNodes).find(n=>n.nodeType===Node.TEXT_NODE);if(node){if(node.nodeValue!==names[5])node.nodeValue=names[5]}else s.appendChild(document.createTextNode(names[5]));s.setAttribute('aria-label',names[5]);s.title=names[5]}
 }
 function arrange(){
  const wanted=order.map(id=>nav.querySelector(':scope > button[data-view="'+id+'"]')).filter(Boolean),s=nav.querySelector(':scope > button[data-nav-shericeri="1"]');if(s)wanted.push(s);
  const current=Array.from(nav.children).filter(el=>el.matches('button'));if(wanted.some((el,i)=>current[i]!==el))wanted.forEach(el=>nav.appendChild(el));
  const active=app.style.display!=='none'&&(!auth||getComputedStyle(auth).display==='none'),mobile=window.innerWidth<=650;
  if(active&&mobile){
   const sub=document.getElementById('aibosCommandSubnav');
   if(picker&&picker.parentElement!==side)side.insertBefore(picker,sub||null);
   if(picker&&sync&&(sync.parentElement!==side||sync.previousElementSibling!==picker))side.insertBefore(sync,picker.nextSibling);
  }else{
   if(picker&&picker.parentElement===side)document.body.appendChild(picker);
   if(sync&&sync.parentElement!==main)main.insertBefore(sync,main.firstChild);
  }
  main.style.removeProperty('margin-top');
  paint(picker?.querySelector('select')?.value||window.AIBOS_I18N?.getLanguage?.()||document.documentElement.lang||'en');
 }
 const select=picker?.querySelector('select');select?.addEventListener('change',()=>paint(select.value));
 window.addEventListener('aibos:languagechange',e=>{paint(e.detail?.language||select?.value||'en');arrange()});
 window.addEventListener('resize',arrange,{passive:true});window.addEventListener('orientationchange',arrange,{passive:true});
 const observer=new MutationObserver(arrange);observer.observe(app,{attributes:true,attributeFilter:['style']});if(auth)observer.observe(auth,{attributes:true,attributeFilter:['style']});
 arrange();
})();
