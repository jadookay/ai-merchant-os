
(function(){
  if(typeof window.renderReports!=='function'||window.renderReports.__ifrsPresentationWrapped)return;
  const original=window.renderReports;
  const labelMap={"Current assets":["Actifs courants","Umutungo w’igihe gito"],"Total current assets":["Total des actifs courants","Umutungo w’igihe gito wose"],"Non-current assets":["Actifs non courants","Umutungo w’igihe kirekire"],"Total non-current assets":["Total des actifs non courants","Umutungo w’igihe kirekire wose"],"Unclassified assets":["Actifs non classés","Umutungo utarashyizwe mu byiciro"],"Total unclassified assets":["Total des actifs non classés","Umutungo utarashyizwe mu byiciro wose"],"Total assets":["Total des actifs","Umutungo wose"],"Current liabilities":["Passifs courants","Imyenda y’igihe gito"],"Total current liabilities":["Total des passifs courants","Imyenda y’igihe gito yose"],"Non-current liabilities":["Passifs non courants","Imyenda y’igihe kirekire"],"Total non-current liabilities":["Total des passifs non courants","Imyenda y’igihe kirekire yose"],"Unclassified liabilities":["Passifs non classés","Imyenda itarashyirwa mu byiciro"],"Total unclassified liabilities":["Total des passifs non classés","Imyenda itarashyirwa mu byiciro yose"],"Total liabilities":["Total des passifs","Imyenda yose"],"Equity":["Capitaux propres","Imari shingiro"],"Retained earnings / current period profit":["Résultats non distribués / résultat de la période","Inyungu zasigaye / inyungu y’iki gihe"],"Total equity":["Total des capitaux propres","Imari shingiro yose"],"Total liabilities and equity":["Total des passifs et des capitaux propres","Imyenda n’imari shingiro byose hamwe"],"Revenue":["Chiffre d’affaires","Amafaranga yinjijwe mu igurisha"],"Total revenue":["Total du chiffre d’affaires","Amafaranga yose yinjijwe mu igurisha"],"Cost of sales":["Coût des ventes","Ikiguzi cy’ibyagurishijwe"],"Total cost of sales":["Total du coût des ventes","Ikiguzi cy’ibyagurishijwe cyose"],"Gross profit":["Marge brute","Inyungu mbumbe"],"Inventory write-offs / stock losses":["Sorties et pertes de stock","Ibicuruzwa byakuwe mu bubiko n’igihombo cyabyo"],"Other income":["Autres produits","Ayandi mafaranga yinjijwe"],"Total other income":["Total des autres produits","Ayandi mafaranga yose yinjijwe"],"Operating expenses":["Charges d’exploitation","Amafaranga akoreshwa mu bikorwa"],"Total operating expenses":["Total des charges d’exploitation","Amafaranga yose akoreshwa mu bikorwa"],"Profit before tax":["Résultat avant impôt","Inyungu mbere y’imisoro"],"Income tax expense":["Charge d’impôt sur le revenu","Ikiguzi cy’umusoro ku nyungu"],"Total income tax expense":["Total de la charge d’impôt sur le revenu","Ikiguzi cy’umusoro ku nyungu cyose"],"Profit for the period":["Résultat de la période","Inyungu y’iki gihe"]};
  const labelText=label=>{const t=labelMap[label];return t?sheriLocalized(label,t[0],t[1]):label};
  const accountLabelMap={
    '1000':['Caisse','Amafaranga ari mu isanduku','Fedha taslimu'],
    '1010':['Comptes bancaires','Konti za banki','Akaunti za benki'],
    '1020':['Argent mobile','Amafaranga yo kuri telefoni','Pesa za simu'],
    '1100':['Comptes clients','Amafaranga abakiriya batubereyemo','Madeni ya wateja'],
    '1200':['Stocks','Ibicuruzwa biri mu bubiko','Hisa za bidhaa'],
    '2000':['Comptes fournisseurs','Amafaranga tubereyemo abatanga ibicuruzwa','Madeni ya wasambazaji'],
    '2050':['Charges à payer','Amafaranga y’ibyakoreshejwe atarishyurwa','Gharama zilizokusanywa kulipwa'],
    '2100':['Impôts à payer','Imisoro igomba kwishyurwa','Kodi zinazopaswa kulipwa'],
    '2110':['TVA déductible à récupérer','Umusoro ku nyongeragaciro twishyuwe tugomba gusubizwa','Kodi ya pembejeo inayodaiwa'],
    '2200':['Autres passifs','Indi myenda','Madeni mengine'],
    '2210':['Salaires nets à payer','Imishahara isigaye kwishyurwa','Mishahara halisi inayopaswa kulipwa'],
    '2220':['PAYE à payer','PAYE igomba kwishyurwa','PAYE inayopaswa kulipwa'],
    '2230':['Cotisations de pension RSSB à payer','Imisanzu ya pansiyo ya RSSB igomba kwishyurwa','Michango ya pensheni ya RSSB inayopaswa kulipwa'],
    '2240':['Cotisations RSSB pour risques professionnels à payer','Imisanzu ya RSSB y’impanuka zo ku kazi igomba kwishyurwa','Michango ya RSSB ya hatari za kazini inayopaswa kulipwa'],
    '2250':['Cotisations RSSB pour prestations de maternité à payer','Imisanzu ya RSSB y’ubwishingizi bw’ababyeyi igomba kwishyurwa','Michango ya RSSB ya mafao ya uzazi inayopaswa kulipwa'],
    '2260':['Cotisations mutuelles de santé communautaire à payer','Imisanzu ya Mituweli igomba kwishyurwa','Michango ya bima ya afya ya jamii inayopaswa kulipwa'],
    '2270':['Retenue à la source sur les paiements aux prestataires à payer','Umusoro ukatwa ku bo twishyura ugomba kwishyurwa','Kodi ya zuio kwa wakandarasi inayopaswa kulipwa'],
    '3000':['Capitaux propres du propriétaire','Imari shingiro ya nyir’ubucuruzi','Mtaji wa mmiliki'],
    '3100':['Prélèvements du propriétaire','Amafaranga nyir’ubucuruzi yikuye mu bucuruzi','Fedha alizochukua mmiliki'],
    '4000':['Chiffre d’affaires','Amafaranga yinjijwe mu igurisha','Mapato ya mauzo'],
    '4050':['Retours et remises sur ventes','Ibicuruzwa byagarujwe n’igabanyirizwa ry’ibiciro','Marejesho na punguzo la mauzo'],
    '4100':['Autres produits','Ayandi mafaranga yinjijwe','Mapato mengine'],
    '5000':['Coût des marchandises vendues','Ikiguzi cy’ibicuruzwa byagurishijwe','Gharama ya bidhaa zilizouzwa'],
    '6000':['Charges d’exploitation','Amafaranga akoreshwa mu bikorwa','Gharama za uendeshaji'],
    '6100':['Charge fiscale','Ikiguzi cy’imisoro','Gharama ya kodi'],
    '6200':['Services et honoraires professionnels','Serivisi n’amafaranga y’abanyamwuga','Huduma na ada za kitaalamu'],
    '6300':['Charges de salaires','Ikiguzi cy’imishahara','Gharama za mishahara'],
    '6310':['Cotisations patronales','Imisanzu y’umukoresha ku bakozi','Michango ya mwajiri kwa wafanyakazi']
  };
  function sheriLocalizedAccountName(account){
    const code=String(account?.code??'');
    const english=String(account?.name??'');
    const translations=accountLabelMap[code];
    if(!translations)return english;
    const lang=typeof sheriLangCode==='function'?sheriLangCode():'en';
    return lang==='fr'?translations[0]:(lang==='rw'?translations[1]:(lang==='sw'?translations[2]:english));
  }
  const moneyRow=(label,value,cls='')=>'<div class="row '+cls+'"><span>'+labelText(label)+'</span><b>'+money(value)+'</b></div>';
  const section=(label,rows,totalLabel,total)=>'<div class="row statement-section-row"><span>'+labelText(label)+'</span><b></b></div>'+rows+moneyRow(totalLabel,total,'statement-total-row');
  function accountRows(accounts,balances,naturalSide){
    return accounts.filter(a=>Math.abs(Number(balances?.[a.code]||0))>0.005).map(a=>{
      const defaultSide=['liability','equity','income'].includes(a.type)?'credit':'debit';
      const side=String(a.normal_balance||defaultSide).toLowerCase();
      const value=Number(balances[a.code]||0)*(side===naturalSide?1:-1);
      return moneyRow(esc(sheriLocalizedAccountName(a))+' <small>('+esc(a.code)+')</small>',value);
    }).join('');
  }
  function totalRows(accounts,balances,naturalSide){
    return accounts.reduce((sum,a)=>{
      const defaultSide=['liability','equity','income'].includes(a.type)?'credit':'debit';
      const side=String(a.normal_balance||defaultSide).toLowerCase();
      const value=Number(balances?.[a.code]||0);
      return sum+(side===naturalSide?value:-value);
    },0);
  }
  function accountRowsAdjusted(accounts,balances,naturalSide,adjustments={}){
    return accounts.map(a=>{
      const defaultSide=['liability','equity','income'].includes(a.type)?'credit':'debit';
      const side=String(a.normal_balance||defaultSide).toLowerCase();
      const raw=Number(balances?.[a.code]||0);
      const value=(side===naturalSide?raw:-raw)-Number(adjustments[a.code]||0);
      return Math.abs(value)>0.005?moneyRow(esc(sheriLocalizedAccountName(a))+' <small>('+esc(a.code)+')</small>',value):'';
    }).join('');
  }
  function sourceAccountTotal(sourceType,accountCode,startDate,endDate){
    const entries=state.journalEntries||[],lines=state.journalLines||[];
    const adjustmentIds=new Set(entries.filter(e=>e.source_type===sourceType).flatMap(e=>[e.id,e.source_id].filter(Boolean)));
    const accountsById=new Map((state.accounts||[]).map(a=>[a.id,a]));
    const reversed=new Set(entries.filter(e=>!e.voided&&['sale_void','sale_cogs_void','accounting_correction','purchase_void'].includes(e.source_type)).map(e=>e.source_id));
    const entriesById=new Map(entries.map(e=>[e.id,e]));
    let total=0;
    for(const line of lines){
      const entry=entriesById.get(line.journal_entry_id);
      if(!entry||!(entry.source_type===sourceType||(entry.source_type==='accounting_correction'&&adjustmentIds.has(entry.source_id))))continue;
      if(entry.voided&&!reversed.has(entry.id)&&!reversed.has(entry.source_id))continue;
      const date=String(entry.entry_date||entry.created_at||'').slice(0,10);
      if(endDate&&date>endDate)continue;
      if(startDate&&date<startDate)continue;
      if(accountsById.get(line.account_id)?.code!==accountCode)continue;
      total+=Number(line.debit||0)-Number(line.credit||0);
    }
    return total;
  }
  const wrapped=function(){
    original.apply(this,arguments);
    try{
      if(!Array.isArray(state.accounts)||!state.accounts.length||!Array.isArray(state.journalEntries))return;
      const end=sheriReportEnd||sheriLocalDateKey(new Date()),start=sheriReportStart||'';
      const bs=accReportTotals(null,end),period=accReportTotals(start,end),accounts=state.accounts;
      const assetsList=accounts.filter(a=>a.type==='asset'),liabList=accounts.filter(a=>a.type==='liability'),equityList=accounts.filter(a=>a.type==='equity');
      // Statement classification is account metadata, never inferred from account-code ranges.
      const currentAssets=assetsList.filter(a=>a.balance_sheet_class==='current');
      const nonCurrentAssets=assetsList.filter(a=>a.balance_sheet_class==='non_current');
      const unclassifiedAssets=assetsList.filter(a=>!['current','non_current','not_applicable'].includes(a.balance_sheet_class));
      const currentLiabs=liabList.filter(a=>a.balance_sheet_class==='current');
      const nonCurrentLiabs=liabList.filter(a=>a.balance_sheet_class==='non_current');
      const unclassifiedLiabs=liabList.filter(a=>!['current','non_current','not_applicable'].includes(a.balance_sheet_class));
      const currentAssetsTotal=totalRows(currentAssets,bs,'debit'),nonCurrentAssetsTotal=totalRows(nonCurrentAssets,bs,'debit'),unclassifiedAssetsTotal=totalRows(unclassifiedAssets,bs,'debit');
      const currentLiabsTotal=totalRows(currentLiabs,bs,'credit'),nonCurrentLiabsTotal=totalRows(nonCurrentLiabs,bs,'credit'),unclassifiedLiabsTotal=totalRows(unclassifiedLiabs,bs,'credit');
      const assets=accStatementTotal('asset',bs,'debit'),liabilities=accStatementTotal('liability',bs,'credit');
      const cumulative=accStatementTotal('income',bs,'credit')-accStatementTotal('cogs',bs,'debit')-accStatementTotal('expense',bs,'debit');
      const equity=accStatementTotal('equity',bs,'credit')+cumulative;
      const periodIncome=accStatementTotal('income',period,'credit'),periodCogs=accStatementTotal('cogs',period,'debit');
      const salesIncomeAccounts=accounts.filter(a=>['4000','4050'].includes(String(a.code)));
      const otherIncomeAccounts=accounts.filter(a=>a.type==='income'&&!['4000','4050'].includes(String(a.code)));
      const salesRevenue=totalRows(salesIncomeAccounts,period,'credit'),otherIncome=totalRows(otherIncomeAccounts,period,'credit');
      const expenseAccounts=accounts.filter(a=>a.type==='expense'),operatingAccounts=expenseAccounts.filter(a=>String(a.code)!=='6100'),taxAccounts=expenseAccounts.filter(a=>String(a.code)==='6100');
      const inventoryWriteOffs=sourceAccountTotal('inventory_adjustment','6000',start,end);
      const operatingExpenses=totalRows(operatingAccounts,period,'debit')-inventoryWriteOffs,taxExpense=totalRows(taxAccounts,period,'debit');
      const net=periodIncome-periodCogs-operatingExpenses-inventoryWriteOffs-taxExpense,pretax=net+taxExpense;
      const plEl=document.getElementById('accPL'),bsEl=document.getElementById('accBS');
      const prefix=el=>(el?.innerHTML||'').match(/^(.*?)(?=<div class="row")/s)?.[1]||'';
      const periodText='<div class="statement-period"><span>'+sheriLocalized('For the period ended','Pour la période close le','Igihe cyarangiye ku')+'</span> '+esc(end)+(start?' (from '+esc(start)+')':'')+' · '+esc(state.merchant?.currency||'')+'</div>';
      const asAt='<div class="statement-period"><span>'+sheriLocalized('As at','Au','Kugeza ku')+'</span> '+esc(end)+' · '+esc(state.merchant?.currency||'')+'</div>';
      if(bsEl){
        const rowsCurrentAssets=accountRows(currentAssets,bs,'debit'),rowsNonCurrentAssets=accountRows(nonCurrentAssets,bs,'debit'),rowsUnclassifiedAssets=accountRows(unclassifiedAssets,bs,'debit');
        const rowsCurrentLiab=accountRows(currentLiabs,bs,'credit'),rowsNonCurrentLiab=accountRows(nonCurrentLiabs,bs,'credit'),rowsUnclassifiedLiab=accountRows(unclassifiedLiabs,bs,'credit'),rowsEquity=accountRows(equityList,bs,'credit');
        const unclassifiedTotal=unclassifiedAssetsTotal+unclassifiedLiabsTotal;
        const unclassifiedNotice=(Math.abs(unclassifiedTotal)>0.005)?'<div class="sub" style="margin:8px 0;padding:9px;border:1px solid #d97706;border-radius:8px;color:#92400e;background:#fffbeb">'+sheriLocalized('Some balance-sheet accounts have not been classified as current or non-current. Their balances are shown separately and must be classified before relying on the current/non-current subtotals.','Certains comptes du bilan ne sont pas classés en courant ou non courant. Leurs soldes sont présentés séparément et doivent être classés avant de se fier aux sous-totaux.','Konti zimwe zo ku rupapuro rw’umutungo n’imyenda ntizashyizwe mu byiciro by’igihe gito cyangwa kirekire. Zerekanwa ukwazo kandi zigomba gushyirwa mu byiciro mbere yo kwishingikiriza ku mibare yazo.')+'</div>':'';
        const notices=prefix(bsEl);
        bsEl.innerHTML=notices+'<div class="row statement-section-row"><span>'+sheriLocalized('Statement of financial position','État de la situation financière','Imiterere y’umutungo n’imyenda')+'</span><b></b></div>'+asAt+unclassifiedNotice+
          section('Current assets',rowsCurrentAssets,'Total current assets',currentAssetsTotal)+
          section('Non-current assets',rowsNonCurrentAssets,'Total non-current assets',nonCurrentAssetsTotal)+
          section('Unclassified assets',rowsUnclassifiedAssets,'Total unclassified assets',unclassifiedAssetsTotal)+
          moneyRow('Total assets',assets,'statement-total-row')+
          section('Current liabilities',rowsCurrentLiab,'Total current liabilities',currentLiabsTotal)+
          section('Non-current liabilities',rowsNonCurrentLiab,'Total non-current liabilities',nonCurrentLiabsTotal)+
          section('Unclassified liabilities',rowsUnclassifiedLiab,'Total unclassified liabilities',unclassifiedLiabsTotal)+
          moneyRow('Total liabilities',liabilities,'statement-total-row')+
          section('Equity',rowsEquity+moneyRow('Retained earnings / current period profit',cumulative),'Total equity',equity)+
          moneyRow('Total liabilities and equity',liabilities+equity,'statement-total-row')+
          '<div class="sub" style="margin-top:8px">'+sheriLocalized('Assets = liabilities + equity. '+(Math.abs(assets-liabilities-equity)<=0.005?'The statement balances.':'Difference: '+money(assets-liabilities-equity)+'. The statement is not reconciled.'),'Actifs = passifs + capitaux propres. '+(Math.abs(assets-liabilities-equity)<=0.005?'Le bilan est équilibré.':'Écart : '+money(assets-liabilities-equity)+'. Le bilan n’est pas rapproché.'),'Umutungo = imyenda + imari shingiro. '+(Math.abs(assets-liabilities-equity)<=0.005?'Imiterere y’umutungo n’imyenda irahuye.':'Itandukaniro: '+money(assets-liabilities-equity)+'. Imiterere y’umutungo n’imyenda ntirahuye.'))+'</div><div class="sub" style="margin-top:8px">'+sheriLocalized('IFRS-style presentation using posted ledger balances. Full IFRS compliance also requires complete records and appropriate policies for accruals, depreciation, impairment, provisions and tax.','Présentation inspirée des IFRS à partir des soldes comptabilisés. Une conformité complète aux IFRS exige également des dossiers complets et des méthodes adaptées pour les charges à payer, les amortissements, les dépréciations, les provisions et les impôts.','Imiterere ishingiye ku mabwiriza ya IFRS ikoresha amafaranga yanditswe mu bitabo by’ibaruramari. Gukurikiza IFRS byuzuye bisaba inyandiko zuzuye n’amabwiriza akwiye ku mafaranga agomba kwishyurwa, igabanyuka ry’agaciro k’umutungo, ibigenerwa ibyago n’imisoro.')+'</div>';
      }
      if(plEl){
        const cogsAccounts=accounts.filter(a=>a.type==='cogs');
        const incomeRows=accountRows(salesIncomeAccounts,period,'credit'),otherIncomeRows=accountRows(otherIncomeAccounts,period,'credit'),cogsRows=accountRows(cogsAccounts,period,'debit');
        const opRows=accountRowsAdjusted(operatingAccounts,period,'debit',{'6000':inventoryWriteOffs}),taxRows=accountRows(taxAccounts,period,'debit');
        plEl.innerHTML=prefix(plEl)+'<div class="row statement-section-row"><span>'+sheriLocalized('Statement of profit or loss','État du résultat','Raporo y’inyungu cyangwa igihombo')+'</span><b></b></div>'+periodText+
          section('Revenue',incomeRows,'Total revenue',salesRevenue)+
          section('Cost of sales',cogsRows,'Total cost of sales',periodCogs)+
          moneyRow('Gross profit',salesRevenue-periodCogs,'statement-total-row')+
          (Math.abs(inventoryWriteOffs)>0.005?moneyRow('Inventory write-offs / stock losses',inventoryWriteOffs):'')+
          section('Other income',otherIncomeRows,'Total other income',otherIncome)+
          section('Operating expenses',opRows,'Total operating expenses',operatingExpenses)+
          moneyRow('Profit before tax',pretax,'statement-total-row')+
          section('Income tax expense',taxRows,'Total income tax expense',taxExpense)+
          moneyRow('Profit for the period',net,'statement-total-row')+'<div class="sub" style="margin-top:8px">'+sheriLocalized('IFRS-style presentation using posted ledger balances. Full IFRS compliance also requires complete records and appropriate policies for accruals, depreciation, impairment, provisions, tax and current/non-current classification.','Présentation inspirée des IFRS à partir des soldes comptabilisés. Une conformité complète aux IFRS exige aussi des dossiers complets et des méthodes adaptées pour les charges à payer, les amortissements, les dépréciations, les provisions, les impôts et la classification courant/non courant.','Imiterere ishingiye kuri IFRS ikoresha inyandiko z’ibaruramari. Gukurikiza IFRS byuzuye bisaba inyandiko zuzuye n’amabwiriza akwiye ku mafaranga agomba kwishyurwa, igabanyuka ry’agaciro k’umutungo, ibigenerwa ibyago, imisoro no gushyira konti mu byiciro by’igihe gito cyangwa kirekire.')+'</div>';
      }
    }catch(e){console.warn('[AIBOS IFRS statement presentation]',e)}
  };
  wrapped.__ifrsPresentationWrapped=true;window.renderReports=wrapped;
})()
