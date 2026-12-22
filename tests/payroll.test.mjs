import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const payroll = readFileSync(new URL("../payroll.js", import.meta.url), "utf8");
const foundation = readFileSync(new URL("../supabase/migrations/20261125120000_rwanda_payroll_foundation.sql", import.meta.url), "utf8");
const restrictions = readFileSync(new URL("../supabase/migrations/20261125123000_restrict_payroll_workflow_writes.sql", import.meta.url), "utf8");
const futurePension = readFileSync(new URL("../supabase/migrations/20261125130000_rwanda_future_pension_rates.sql", import.meta.url), "utf8");
const workflows = readFileSync(new URL("../supabase/migrations/20261125140000_rwanda_payroll_run_workflows.sql", import.meta.url), "utf8");
const compensationHistory = readFileSync(new URL("../supabase/migrations/20261125170000_payroll_compensation_history.sql", import.meta.url), "utf8");
const statutoryPayments = readFileSync(new URL("../supabase/migrations/20261125180000_rwanda_payroll_statutory_payments.sql", import.meta.url), "utf8");

test("Payroll is reachable from AIBOS Command Center navigation and hub", () => {
  assert.ok(html.includes("onclick=\"show('payroll')\">Payroll</button>"));
  assert.ok(html.includes("onclick=\"show('payroll')\"><h2>👥 Payroll</h2>"));
  assert.ok(html.includes("id=\"payroll\""));
  assert.ok(html.includes("'businessInsight','payroll'"));
  assert.ok(html.includes('src="payroll.js?v=1"'));
});

test("Rwanda payroll page is multilingual and keeps tax declarations and money transfers external", () => {
  for (const value of ["en:{", "rw:{", "fr:{", "PAYE", "RSSB Pension", "Occupational Hazards"])
    assert.ok(payroll.includes(value), "Missing payroll support: " + value);
  assert.match(payroll, /RRA\/RSSB declarations and bank or mobile-money transfers remain external/);
  assert.ok(payroll.includes("payrollCreateRun"));
  assert.ok(payroll.includes("aibosPayrollRunAction"));
  assert.ok(payroll.includes("aibosPayrollPayRun"));
  assert.ok(payroll.includes("aibosPayrollPayslips"));
  assert.ok(payroll.includes("max=\"29\""));
  assert.ok(payroll.includes("secondaryConfirm"));
  assert.ok(payroll.includes("maternityEmployee=Math.round((basic+otherRecurring+benefits)*.003)"));
  assert.ok(payroll.includes("cbhi=Math.round(Math.max(0,gross-paye-employeePension-maternityEmployee)*.005)"));
});

test("PAYE estimator includes permanent, casual and secondary-employer classifications", () => {
  assert.match(payroll, /type==='secondary_employer'.*\.30/);
  assert.match(payroll, /type==='casual'.*\.15/);
  assert.match(payroll, /Math\.min\(g,100000\).*\.10/);
  assert.match(payroll, /Math\.min\(g,200000\).*\.20/);
  assert.match(payroll, /g-200000\).*\.30/);
});

test("payroll tables are tenant-scoped and RLS protected", () => {
  for (const table of ["payroll_employees","payroll_rule_sets","payroll_pay_runs","payroll_pay_items","payroll_payments","payroll_reminders"]) {
    assert.ok(foundation.includes("create table if not exists public." + table));
    assert.ok(foundation.includes("alter table public." + table + " enable row level security"));
  }
  assert.ok(foundation.includes("private.user_can_access_merchant(merchant_id,'manage_payroll')"));
});

test("Rwanda PAYE and pension rules are effective-dated", () => {
  assert.ok(foundation.includes("'PAYE_PERMANENT'"));
  assert.ok(foundation.includes("'PAYE_CASUAL'"));
  assert.ok(foundation.includes("'PAYE_SECONDARY'"));
  assert.ok(foundation.includes("'RSSB_PENSION'"));
  assert.ok(foundation.includes("'2025-01-01'"));
  assert.ok(foundation.includes("'RSSB_OCCUPATIONAL_HAZARDS'"));
  for (const [date,rate] of [["2027-01-01","0.07"],["2028-01-01","0.08"],["2029-01-01","0.09"],["2030-01-01","0.10"]]) {
    assert.ok(futurePension.includes(date));
    assert.ok(futurePension.includes(rate));
  }
  assert.ok(payroll.includes("period>='2030-01' ? 0.20"));
  assert.ok(payroll.includes("period>='2027-01' ? 0.14"));
  assert.match(payroll, /type==='casual'\)return Math\.round\(Math\.max\(0,g-60000\)\*\.15\)/);
});

test("payroll run, payslip item, salary payment and reminder writes are not exposed directly", () => {
  for (const table of ["payroll_pay_runs","payroll_pay_items","payroll_payments"])
    assert.ok(restrictions.includes("revoke insert, update, delete on public." + table + " from authenticated"));
  assert.ok(restrictions.includes("revoke delete on public.payroll_employees from authenticated"));
});

test("owner dashboard reminder generation is idempotent and dismissal does not mark payment", () => {
  assert.ok(payroll.includes("ensureStatutoryReminders"));
  assert.ok(payroll.includes("onConflict:'merchant_id,idempotency_key',ignoreDuplicates:true"));
  assert.ok(payroll.includes("status:'dismissed'"));
  assert.ok(payroll.includes("ensureRunReminders"));
  assert.ok(payroll.includes("reminder_type:'pay_salaries'"));
  assert.ok(payroll.includes("reminder_type:'approve_payroll'"));
  assert.ok(payroll.includes("reminder_type:'prepare_payroll'"));
  assert.ok(payroll.includes("maternity_due"));
  assert.ok(payroll.includes("cbhi_due"));
  assert.ok(payroll.includes("t('maternityTitleReminder')"));
  assert.ok(payroll.includes("t('cbhiTitleReminder')"));
  assert.ok(!payroll.includes("status:'paid'"));
});

test("Payroll headings and navigation react to the selected app language", () => {
  assert.ok(payroll.includes("pageTitle"));
  assert.ok(payroll.includes("translateHeader"));
  assert.ok(payroll.includes("hubTitle:'👥 Imishahara'"));
  assert.ok(payroll.includes("hubTitle:'👥 Paie'"));
  assert.ok(payroll.includes("#businessOS .aibos-command-grid button"));
  assert.ok(payroll.includes("aibos:languagechange"));
  assert.ok(payroll.includes("getElementById('aibosLanguageSelect')"));
  assert.ok(payroll.includes("host.dataset.lang!==lang()"));
  for (const key of ["maternityTitle","cbhiTitle","payeTitleReminder","maternityTitleReminder","cbhiTitleReminder"])
    assert.ok((payroll.match(new RegExp(key+':','g'))||[]).length>=3,key+" must be translated in all three languages");
});

test("CBHI uses employee net cash salary before CBHI and does not subtract employer contributions", () => {
  assert.ok(workflows.includes("v_gross-v_paye-v_pension_employee-v_maternity_employee"));
  assert.ok(workflows.includes("cash_gross_less_paye_employee_pension_and_maternity_contributions"));
  assert.ok(!workflows.includes("v_taxable_income-v_paye-v_pension_employee-v_pension_employer-v_hazards-v_maternity_employee-v_maternity_employer"));
  assert.ok(payroll.includes("Math.max(0,gross-paye-employeePension-maternityEmployee)*.005"));
});

test("RSSB employee registration reminder reflects the seven-day statutory period", () => {
  assert.ok(payroll.includes("within 7 working days after employment starts"));
  assert.ok(payroll.includes("dans les 7 jours ouvrables suivant le début de l’emploi"));
  assert.ok(payroll.includes("while(workdays<7)"));
  assert.ok(payroll.includes("due.getDay()!==0&&due.getDay()!==6"));
});

test("Payroll workflow RPCs create, submit, approve, post and pay with server-side authorization", () => {
  for (const fn of [
    "shericeri_create_payroll_run",
    "shericeri_submit_payroll_run",
    "shericeri_approve_payroll_run",
    "shericeri_post_payroll_run",
    "shericeri_record_payroll_payment"
  ]) {
    assert.ok(workflows.includes("function public."+fn));
    assert.ok(workflows.includes("revoke all on function public."+fn));
    assert.match(workflows,new RegExp("grant execute on function public\\."+fn+"\\([^;]+\\) to authenticated"));
  }
  assert.ok(workflows.includes("private.user_can_access_merchant(p_merchant_id,'manage_payroll')"));
  assert.ok(workflows.includes("private.user_can_access_merchant(p_merchant_id,'manage_finance')"));
  assert.ok(workflows.includes("casual_days_in_tax_year between 1 and 29"));
  assert.ok(workflows.includes("secondary_employer_confirmed"));
  assert.ok(workflows.includes("less than 30 days of engagement during the tax year"));
  assert.ok(workflows.includes("status='approved'"));
  assert.ok(workflows.includes("source_type,source_id,created_by"));
  assert.ok(workflows.includes("payroll_run"));
  assert.ok(workflows.includes("payroll_payment"));
  assert.ok(workflows.includes("pg_advisory_xact_lock"));
  assert.ok(workflows.includes("amount_paid_total=amount_paid_total+p_amount"));
  assert.ok(workflows.includes("Accounting period is locked"));
});

test("Payroll chart-of-account mappings are validated and salary journals use dedicated accounts", () => {
  for (const code of ["6300","6310","2210","2220","2230","2240"])
    assert.ok(workflows.includes("code='"+code+"'"));
  assert.ok(workflows.includes("type='expense' and normal_balance='debit'"));
  assert.ok(workflows.includes("type='liability' and normal_balance='credit'"));
  assert.ok(workflows.includes("type='asset' and normal_balance='debit'"));
  assert.ok(workflows.includes("no journal was posted"));
  for (const code of ["2250","2260"]) assert.ok(workflows.includes("code='"+code+"'"));
  assert.ok(workflows.includes("maternity_employee"));
  assert.ok(workflows.includes("maternity_employer"));
  assert.ok(workflows.includes("cbhi_employee"));
  assert.ok(workflows.includes("'MATERNITY_LEAVE'"));
  assert.ok(workflows.includes("'CBHI'"));
});

test("Payroll uses verified effective-dated PAYE and Occupational Hazards rules", () => {
  assert.ok(workflows.includes("r.verification_status='verified'"));
  assert.ok(workflows.includes("r.effective_from<=p_period_end"));
  assert.ok(workflows.includes("r.rule_code=v_paye_rule_code"));
  assert.ok(workflows.includes("v_paye_rule_effective_from"));
  assert.ok(workflows.includes("v_hazards_rate"));
  assert.ok(workflows.includes("No verified effective RSSB pension rule"));
  assert.ok(workflows.includes("No verified effective Occupational Hazards rule"));
  assert.ok(workflows.includes("No verified effective maternity contribution rule"));
  assert.ok(workflows.includes("No verified effective CBHI contribution rule"));
  assert.ok(workflows.includes("PAYE band configuration is invalid"));
  assert.ok(workflows.includes("A payroll run must cover one complete calendar month"));
  assert.ok(workflows.includes("r.rule_code='RSSB_OCCUPATIONAL_HAZARDS'"));
});

test("RRA PAYE filing frequency is monthly by default and quarterly only when eligible and elected", () => {
  assert.ok(workflows.includes("create table if not exists public.payroll_employer_settings"));
  assert.ok(workflows.includes("paye_frequency in ('monthly','quarterly')"));
  assert.ok(workflows.includes("annual_turnover<200000000"));
  assert.ok(workflows.includes("quarterly_election_confirmed"));
  assert.ok(workflows.includes("private.user_can_access_merchant(merchant_id,'manage_payroll')"));
  assert.ok(payroll.includes("frequency==='quarterly'&&(turnover===null||turnover>=200000000||!confirmed)"));
  assert.ok(payroll.includes("settings?.paye_frequency==='quarterly'"));
  assert.ok(payroll.includes("paye-quarterly-"));
  assert.ok(payroll.includes("paye-monthly-"));
  assert.ok(payroll.includes("monthlyRelevant"));
  assert.ok(payroll.includes("quarterlyRelevant"));
});

test("Employee compensation edits are audited and history is tenant-protected", () => {
  assert.ok(compensationHistory.includes("payroll_employee_compensation_history"));
  assert.ok(compensationHistory.includes("enable row level security"));
  assert.ok(compensationHistory.includes("private.user_can_access_merchant(merchant_id,'manage_payroll')"));
  assert.ok(compensationHistory.includes("after insert or update of base_salary,transport_allowance,taxable_benefits_in_kind,other_recurring_earnings"));
  assert.ok(compensationHistory.includes("Initial compensation record"));
  assert.ok(payroll.includes("aibosPayrollEditEmployee"));
  assert.ok(payroll.includes("aibosPayrollCompensationHistory"));
});

test("Employees without RSSB numbers receive seven-working-day registration reminders", () => {
  assert.ok(workflows.includes("rssb_registration_due"));
  assert.ok(payroll.includes("rssb-registration-"));
  assert.ok(payroll.includes("while(workdays<7)"));
  assert.ok(payroll.includes("due.getDay()!==0&&due.getDay()!==6"));
  assert.ok(payroll.includes("rssbRegistrationTitle"));
  assert.ok(payroll.includes("if(employee.rssb_member_number)"));
});

test("Taxable benefits in kind flow into PAYE and statutory contribution bases without being paid as cash", () => {
  assert.ok(workflows.includes("taxable_benefits_in_kind"));
  assert.ok(workflows.includes("v_taxable_income:=round(v_gross+v_benefits,2)"));
  assert.ok(workflows.includes("v_paye_rule_code:=case"));
  assert.ok(workflows.includes("'PAYE_CASUAL'"));
  assert.ok(workflows.includes("v_paye_rule->'bands'"));
  assert.ok(foundation.includes('"to":60000'));
  assert.ok(foundation.includes('"rate":0.15'));
  assert.ok(foundation.includes('"flat_rate":0.30'));
  assert.ok(workflows.includes("v_pension_employee:=round(v_taxable_income*v_pension_rate,2)"));
  assert.ok(workflows.includes("cash_payment',false"));
  assert.ok(workflows.includes("'cash_gross_pay',v_gross"));
  assert.ok(compensationHistory.includes("taxable_benefits_in_kind"));
  assert.ok(payroll.includes("payrollCalcBenefits"));
  assert.ok(payroll.includes("payrollBenefits"));
  assert.ok(payroll.includes("payrollCalcOther"));
  assert.ok(payroll.includes("other_recurring_earnings:otherRecurring>0"));
  assert.ok(compensationHistory.includes("old.taxable_benefits_in_kind is distinct from new.taxable_benefits_in_kind"));
  assert.ok(payroll.includes("taxableBenefits"));
});

test("Statutory payment recording reconciles liability balances and clears them with journals", () => {
  assert.ok(statutoryPayments.includes("payroll_statutory_payments"));
  assert.ok(statutoryPayments.includes("shericeri_get_payroll_statutory_balance"));
  assert.ok(statutoryPayments.includes("shericeri_record_payroll_statutory_payment"));
  assert.ok(statutoryPayments.includes("private.user_can_access_merchant(p_merchant_id,'manage_finance')"));
  assert.ok(statutoryPayments.includes("private.user_can_access_merchant(p_merchant_id,'manage_payroll')"));
  assert.ok(statutoryPayments.includes("p.amount"));
  assert.ok(statutoryPayments.includes("j.voided=false"));
  assert.ok(statutoryPayments.includes("Payment exceeds outstanding statutory liability"));
  assert.ok(statutoryPayments.includes("General ledger liability balance is below"));
  assert.ok(statutoryPayments.includes("payroll_statutory_payment"));
  assert.ok(statutoryPayments.includes("status='completed'"));
  assert.ok(statutoryPayments.includes("paye-quarterly-"));
});

test("Owner dashboard can record statutory payments against RRA and RSSB reminders", () => {
  assert.ok(payroll.includes("recordStatutoryPayment"));
  assert.ok(payroll.includes("aibosPayrollRecordStatutoryPayment"));
  assert.ok(payroll.includes("data-statutory-payment"));
  assert.ok(payroll.includes("shericeri_get_payroll_statutory_balance"));
  assert.ok(payroll.includes("shericeri_record_payroll_statutory_payment"));
  assert.ok(payroll.includes("sessionStorage.getItem(storageKey)"));
});

test("payroll JavaScript parses", () => {
  assert.doesNotThrow(() => new Script(payroll, { filename: "payroll.js" }));
});


test("isolated preview exposes Rwanda payroll in Command Center without losing credit POS", () => {
  const previewHtml = readFileSync(new URL("../preview-live/index.html", import.meta.url), "utf8");
  const previewPayroll = readFileSync(new URL("../preview-live/payroll.js", import.meta.url), "utf8");
  assert.ok(previewHtml.includes("onclick=\"show('payroll')\">Payroll</button>"));
  assert.ok(previewHtml.includes("onclick=\"show('payroll')\"><h2>👥 Payroll</h2>"));
  assert.ok(previewHtml.includes('id="payroll"'));
  assert.ok(previewHtml.includes("businessInsight','actionCentre','payroll'"));
  assert.ok(previewHtml.includes('src="payroll.js?v=1"'));
  assert.ok(previewHtml.includes("aibos-credit-pos-v1"));
  assert.ok(previewPayroll.includes("ensureStatutoryReminders"));
  assert.ok(previewPayroll.includes("aibosPayrollRunAction"));
});


test("isolated browser payroll can save a validated payroll-run draft offline and sync only after reconnect", () => {
  const previewPayroll = readFileSync(new URL("../preview-live/payroll.js", import.meta.url), "utf8");
  const start = previewPayroll.indexOf("async function createPayrollRun(){");
  const end = previewPayroll.indexOf("window.aibosPayrollRunAction=", start);
  assert.ok(start >= 0 && end > start, "preview payroll-run action must exist");
  const action = previewPayroll.slice(start, end);
  const offlineDraft = action.indexOf("if(payrollIsOffline()){");
  const onlineWrite = action.indexOf("sb.rpc('shericeri_create_payroll_run'");
  assert.ok(offlineDraft >= 0, "offline payroll run must be stored as a secure local draft");
  assert.ok(onlineWrite > offlineDraft, "offline branch must return before any server RPC");
  assert.ok(action.includes("sheriStoreSecureDraft('payroll_run_draft'"), "offline payroll run must use encrypted browser vault storage");
  assert.ok(action.includes("await loadRuns();return;"), "saved offline payroll draft must refresh the visible run list");
  assert.ok(previewPayroll.includes("const runDrafts=await sheriLoadSecureDrafts('payroll_run_draft')"), "reconnect flow must discover saved payroll-run drafts");
  assert.ok(previewPayroll.includes("sheriDeleteSecureDraft('payroll_run_draft',item.record_id)"), "reconnect flow must clear a draft only after server confirmation");
});
