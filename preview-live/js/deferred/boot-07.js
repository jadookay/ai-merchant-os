
function sheriWrapSyncBatch(name){
  const original=window[name];
  if(typeof original!=='function'||original.__sheriSyncBatchWrapped)return;
  const wrapped=function(...args){return sheriWithSyncBatch(()=>original.apply(this,args));};
  wrapped.__sheriSyncBatchWrapped=true;
  window[name]=wrapped;
}
[
  'recordSale','saveProduct','deleteProduct','addExpense','deleteExpense','addOSPurchase',
  'accEnsureBase','accEnsureOperationalLedger','accCreateInvoice','accCreateBill','accCreatePayment',
  'accCreateBankAccount','accCreateTaxRate','accCreateRecurring','accPostOpeningBalance','accCreateAdjustment'
].forEach(sheriWrapSyncBatch);
