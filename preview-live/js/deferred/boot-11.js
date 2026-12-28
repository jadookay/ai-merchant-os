
(function(){
  const nav=document.querySelector('#appRoot .side .nav');if(!nav)return;
  const labels={en:['Home','Sell','Stock','Setting','AIBOS Command Center','Shericeri'],rw:['Ahabanza','Gurisha','Ibicuruzwa','Igenamiterere','Igenzura ry’ubucuruzi','Shericeri'],fr:['Accueil','Vendre','Stock','Paramètres','Centre de commande AIBOS','Shericeri']};
  let sheri=nav.querySelector('[data-nav-shericeri="1"]');
  if(!sheri){sheri=document.createElement('button');sheri.type='button';sheri.dataset.navShericeri='1';sheri.className='sheri-nav-item';sheri.addEventListener('click',()=>{if(typeof window.launchShericeri==='function')window.launchShericeri()});nav.appendChild(sheri)}
  const portrait=document.querySelector('#dashboard .sheri-launcher .sheri-thumb img');
  function paint(language){
    const names=labels[language]||labels.en;
    Array.from(nav.querySelectorAll('button')).filter(b=>b!==sheri).slice(0,5).forEach((button,index)=>{const label=['⌂','＋','▦','⚙','◈'][index]+' '+names[index];if(button.textContent!==label)button.textContent=label;button.setAttribute('aria-label',names[index])});const subnav=document.getElementById('aibosCommandSubnav');if(subnav){const w={en:['Customer','Suppliers & Purchases','Expenses','Reports','Money','AI Advisor','Forecast','Return','AI Business Insight'],rw:['Umukiriya','Abaranguza n’ibyaguzwe','Amafaranga yakoreshejwe','Raporo','Amafaranga','Umujyanama wa AI','Iteganyagihe','Ibyasubijwe','Inama z’ubucuruzi za AI'],fr:['Clients','Fournisseurs & achats','Dépenses','Rapports','Finances','Conseiller IA','Prévisions','Retours','Conseils IA sur l’entreprise']};subnav.querySelectorAll('button').forEach((b,i)=>{const label=(w[language]||w.en)[i]||b.textContent;if(b.textContent!==label)b.textContent=label})}
    if(portrait&&!sheri.querySelector('.sheri-nav-thumb')){const img=portrait.cloneNode(true);img.removeAttribute('id');img.className='sheri-nav-thumb';img.alt='Shericeri';sheri.appendChild(img)}
    let labelNode=Array.from(sheri.childNodes).find(node=>node.nodeType===Node.TEXT_NODE);
    if(!labelNode){labelNode=document.createTextNode(names[5]);sheri.appendChild(labelNode)}else if(labelNode.nodeValue!==names[5])labelNode.nodeValue=names[5];
    sheri.setAttribute('aria-label',names[5]);sheri.title=names[5];
  }
  const oldLauncher=document.querySelector('#appRoot .side > .sheri-global-launcher');if(oldLauncher)oldLauncher.remove();
  const picker=document.getElementById('aibosLanguageSelect'),getLanguage=()=>picker?.value||window.AIBOS_I18N?.getLanguage?.()||'en';
  paint(getLanguage());
  window.addEventListener('aibos:languagechange',event=>paint(event.detail?.language||getLanguage()));
  picker?.addEventListener('change',()=>paint(getLanguage()));const cb=nav.querySelector('[data-nav-command-center=\"1\"]'),sn=document.getElementById('aibosCommandSubnav');if(cb&&sn){cb.addEventListener('click',()=>{const o=sn.classList.toggle('open');cb.setAttribute('aria-expanded',String(o))});sn.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{sn.classList.remove('open');cb.setAttribute('aria-expanded','false')}))}const st=document.createElement('style');st.id='aibos-command-subnav-style';st.textContent='.aibos-command-subnav{display:none;flex-direction:column;gap:5px;margin:8px 0 0;padding:7px;border:1px solid rgba(247,235,91,.55);border-radius:11px;background:#010080}.aibos-command-subnav.open{display:flex}.aibos-command-subnav button{width:100%;text-align:left;padding:8px 10px;border:1px solid rgba(247,235,91,.4);border-radius:8px;background:#010080;color:#F7EB5B;font-family:inherit;font-size:12.5px;font-weight:600;cursor:pointer}.aibos-command-subnav button:hover{background:#F7EB5B;color:#010080}.aibos-command-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important}@media(max-width:650px){.aibos-command-subnav button{text-align:center;font-size:13px;padding:8px 5px}.aibos-command-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}';document.head.appendChild(st);
})();
