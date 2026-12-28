
(function(){
  const root=document.getElementById('appRoot');
  const nav=root?.querySelector('.side .nav');
  const source=document.querySelector('#dashboard .sheri-launcher .sheri-thumb img');
  if(!root||!nav)return;
  const labels={
    en:['Home','Sell','Stock','Setting','AIBOS Command Center','Shericeri'],
    rw:['Ahabanza','Gurisha','Ibicuruzwa','Igenamiterere','Igenzura ry’ubucuruzi','Shericeri'],
    fr:['Accueil','Vendre','Stock','Paramètres','Centre de commande AIBOS','Shericeri']
  };
  function ensureShericeri(){
    let item=nav.querySelector('[data-nav-shericeri="1"]');
    if(!item){
      item=document.createElement('button');item.type='button';
      item.dataset.navShericeri='1';item.className='sheri-nav-item';
      nav.appendChild(item);
    }
    item.type='button';item.classList.add('sheri-nav-item');
    item.onclick=()=>{if(typeof window.launchShericeri==='function')window.launchShericeri()};
    item.replaceChildren();
    if(source){
      const img=source.cloneNode(true);
      img.removeAttribute('id');img.className='sheri-nav-thumb';img.alt='Shericeri';
      img.removeAttribute('width');img.removeAttribute('height');
      item.appendChild(img);
    }
    const language=(window.AIBOS_I18N?.getLanguage?.()||document.documentElement.lang||'en').slice(0,2);
    item.appendChild(document.createTextNode((labels[language]||labels.en)[5]));
    item.setAttribute('aria-label',(labels[language]||labels.en)[5]);
    item.title=(labels[language]||labels.en)[5];
  }
  function paint(language){
    const lang=(language||window.AIBOS_I18N?.getLanguage?.()||document.documentElement.lang||'en').slice(0,2);
    const names=labels[lang]||labels.en;
    const buttons=Array.from(nav.querySelectorAll(':scope>button')).filter(b=>b!==nav.querySelector('[data-nav-shericeri="1"]'));
    const icons=['⌂','＋','▦','⚙','◈'];
    buttons.slice(0,5).forEach((button,index)=>{
      button.textContent=icons[index]+' '+names[index];
      button.setAttribute('aria-label',names[index]);
    });
    ensureShericeri();
  }
  paint(window.AIBOS_I18N?.getLanguage?.()||document.documentElement.lang||'en');
  window.addEventListener('aibos:languagechange',event=>paint(event.detail?.language));
  if(source&&!source.complete)source.addEventListener('load',()=>paint(),{once:true});
})();
