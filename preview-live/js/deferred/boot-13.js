
(function(){
 const phrases={
  en:{morning:['Good morning,','A fresh start and new opportunities await.'],afternoon:['Good afternoon,','You’re making progress—keep the good momentum.'],evening:['Good evening,','Take a moment to appreciate what you’ve moved forward today.'],night:['Good night,','If you’re still working, remember to take a little care of yourself.']},
  rw:{morning:['Mwaramutse,','Umunsi mushya uzane amahirwe mashya. Turafatanya kuwugira mwiza.'],afternoon:['Mwiriwe,','Komeza utere imbere; buri ntambwe irafite agaciro.'],evening:['Umugoroba mwiza,','Fata akanya wishimire ibyo wagezeho uyu munsi.'],night:['Ijoro ryiza,','Niba ugikora, wibuke no gufata akaruhuko.']},
  fr:{morning:['Bonjour,','Une nouvelle journée apporte de belles possibilités.'],afternoon:['Bon après-midi,','Vous avancez bien : gardez cet élan positif.'],evening:['Bonsoir,','Prenez un instant pour apprécier tout ce que vous avez accompli aujourd’hui.'],night:['Bonne nuit,','Si vous travaillez encore, pensez aussi à prendre soin de vous.']}
 };
 function refresh(){
  const h=document.querySelector('#dashboard .top h1'),name=h?.querySelector('#merchantName');if(!h||!name)return;
  const n=new Date().getHours(),period=n>=5&&n<12?'morning':n>=12&&n<17?'afternoon':n>=17&&n<21?'evening':'night';
  const lang=window.AIBOS_I18N?.getLanguage?.()||'en',copy=(phrases[lang]||phrases.en)[period],first=h.firstChild;
  if(first&&first.nodeType===Node.TEXT_NODE)first.nodeValue=copy[0]+' ';else h.insertBefore(document.createTextNode(copy[0]+' '),name);
  const today=document.getElementById('today');if(today){const date=today.textContent.split(' · ')[0];today.textContent=date+' · '+copy[1];}
 }
 const original=window.render;if(typeof original==='function'&&!original.__timeGreetingWrapped){const wrapped=function(){const r=original.apply(this,arguments);refresh();return r};wrapped.__timeGreetingWrapped=true;window.render=wrapped;}
 window.addEventListener('aibos:languagechange',refresh);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',refresh,{once:true});else refresh();
 setInterval(refresh,60000);
})();
