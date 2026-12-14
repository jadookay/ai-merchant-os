(function(){
'use strict';
const labels={
 en:{title:'AIBOSX receipt branding',help:'This logo appears on merchant receipts and business documents.',address:'Business address (shown on receipts)',placeholder:'Street, sector, district, city'},
 fr:{title:'Identité AIBOSX sur les reçus',help:'Ce logo apparaît sur les reçus et les documents commerciaux.',address:'Adresse de l’entreprise (imprimée sur les reçus)',placeholder:'Rue, secteur, district, ville'},
 rw:{title:'Ikirango cya AIBOSX ku nyemezabuguzi',help:'Iki kirango kigaragara ku nyemezabuguzi no ku nyandiko z’ubucuruzi.',address:'Aderesi y’ubucuruzi (igaragara ku nyemezabuguzi)',placeholder:'Umuhanda, umurenge, akarere, umujyi'},
 sw:{title:'Nembo ya AIBOSX kwenye risiti',help:'Nembo hii huonekana kwenye risiti na nyaraka za biashara.',address:'Anwani ya biashara (itaonekana kwenye risiti)',placeholder:'Mtaa, kata, wilaya, mji'}
};
function apply(){const key=typeof sheriUiLangCode==='function'?sheriUiLangCode():'en',x=labels[key]||labels.en;const set=(id,v)=>{const el=document.getElementById(id);if(el)el.textContent=v};set('aibosReceiptBrandingTitle',x.title);set('aibosReceiptBrandingHelp',x.help);set('setBusinessAddressLabel',x.address);const input=document.getElementById('setBusinessAddress');if(input)input.placeholder=x.placeholder}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',apply,{once:true});else apply();
document.getElementById('aibosLanguageSelect')?.addEventListener('change',apply);
new MutationObserver(apply).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();