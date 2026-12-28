
(function(){
  'use strict';
  window.sheriApplyHomeRange=function(){const mode=document.getElementById('homePeriod')?.value||'all';if(typeof window.sheriApplyDateRange==='function')window.sheriApplyDateRange(mode,'homeStartDate','homeEndDate');};
  const originalRender=window.render;
  if(typeof originalRender==='function'&&!originalRender.__merchantNavWrapped){
    const wrapped=function(){const result=originalRender.apply(this,arguments);const host=document.getElementById('priorities');if(host)Array.from(host.children).forEach(item=>{if(item.dataset.homePriorityWrapped==='1')return;const t=(item.textContent||'').toLowerCase();const target=/restock|stock|expiry|expiration|expired|ibicuruzwa|kurangira igihe/.test(t)?'inventory':/profit|loss|inyungu|igihombo|revenue|amafaranga/.test(t)?'reports':'sales';const b=document.createElement('button');b.type='button';b.className='home-priority';b.dataset.homePriorityWrapped='1';b.innerHTML=item.innerHTML;b.onclick=()=>show(target);item.replaceWith(b);});return result;};
    wrapped.__merchantNavWrapped=true;window.render=wrapped;
  }
  const st=document.createElement('style');st.id='aibos-merchant-navigation-report-shortcuts-style';st.textContent=`
    .sheri-global-launcher{display:flex;align-items:center;justify-content:center;gap:7px;margin:14px 6px 0;padding:11px 9px;border:1px solid #F7EB5B;border-radius:10px;background:#010080;color:#F7EB5B;font-size:13.3px;font-weight:650;cursor:pointer}
    .sheri-global-launcher:hover{background:#11118f}
    .sheri-global-launcher:focus-visible{outline:2px solid #F7EB5B;outline-offset:3px}
    @media(max-width:650px){#appRoot .side .sheri-global-launcher{margin:7px auto 0;min-height:36px;width:100%;max-width:100%;padding:6px 8px}}
    .home-activity,.home-priority{width:100%;font:inherit;color:inherit;text-align:left;background:transparent;border:0;cursor:pointer}
    .home-activity{display:flex;align-items:center;justify-content:space-between;gap:12px;text-decoration:none}
    .home-activity:hover,.home-priority:hover{background:#f8fafc;border-radius:9px}
    .home-activity:focus-visible,.home-priority:focus-visible{outline:2px solid #010080;outline-offset:2px}
    .home-priority{display:block;padding:10px 8px;border-bottom:1px solid var(--line);border-radius:8px}
    #businessOS .legacy-os{display:block!important}
    #businessOS .legacy-os>.metrics{display:none!important}
    #businessOS .legacy-os>.grid2:nth-child(n+3),#businessOS .legacy-os>.card.section{display:none!important}
    #businessOS .legacy-os>.grid2:nth-child(2){display:grid!important}
    @media(max-width:650px){.home-period-card .formgrid{grid-template-columns:1fr 1fr}.home-period-card .formgrid>div:last-child{grid-column:1/-1}}
  `;document.head.appendChild(st);
})();
