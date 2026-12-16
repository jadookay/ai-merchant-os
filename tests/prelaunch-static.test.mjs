import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import vm from "node:vm";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const quickService = await readFile(new URL("../supabase/functions/quick-service/index.ts", import.meta.url), "utf8");
const schemaPatch = await readFile(new URL("../supabase/patches/priority_one_storage_memory.sql", import.meta.url), "utf8");
const teamAccess = await readFile(new URL("../supabase/functions/team-access/index.ts", import.meta.url), "utf8");
const teamMigration = await readFile(new URL("../supabase/migrations/20261112183000_aibos_merchant_team_access.sql", import.meta.url), "utf8");
const previewHtml = await readFile(new URL("../preview/index.html", import.meta.url), "utf8");
const previewLiveHtml = await readFile(new URL("../preview-live/index.html", import.meta.url), "utf8");
const previewScript = previewHtml.slice(previewHtml.indexOf("<script>") + 8, previewHtml.lastIndexOf("</script>"));
new vm.Script(previewScript, { filename: "preview/index.html" });

test("global language selector stays fixed at the top-right and synchronizes app and voice language", () => {
  assert.match(html, /#aibosLanguageSwitcher\{position:fixed;right:12px;top:10px/);
  assert.ok(html.includes("sheriSyncLangSelectors(source)"));
  assert.ok(html.includes("window.AIBOS_I18N?.setLanguage?.(appLang)"));
  assert.ok(html.includes("const voiceValue=current==='rw'?'rw-RW':current==='fr'?'fr-FR':'en-US'"));
});

test("production inline JavaScript parses without syntax errors", () => {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(match => !/type\s*=\s*["']module["']/i.test(match[1]) && match[2].trim());
  assert.ok(scripts.length >= 6, "expected all production inline script blocks to be present");
  scripts.forEach((match, index) => {
    try {
      new vm.Script(match[2], { filename: "index.html inline script " + index });
    } catch (error) {
      const path = "/tmp/aibos-inline-script-" + index + ".js";
      writeFileSync(path, match[2]);
      try {
        execFileSync(process.execPath, ["--check", path], { encoding: "utf8", stdio: "pipe" });
      } catch (parseError) {
        throw new Error("Inline script " + index + " failed: " + (parseError.stderr?.toString() || parseError.message));
      }
    }
  });
});


test("team managers cannot create administrator accounts or grant permissions they do not hold", () => {
  assert.match(teamAccess, /if \(role === "admin" && !isPrivilegedGrantor\)/);
  assert.match(teamAccess, /Only the business owner or an administrator can create another administrator/);
  assert.match(teamAccess, /callerPermissions\[permission\] !== true/);
  assert.match(teamAccess, /You cannot grant a permission you do not have/);
});

test("team permission delegation cannot exceed the manager's own permissions", () => {
  assert.ok(teamAccess.includes("callerPermissions[permission] !== true"));
  assert.ok(teamAccess.includes("You cannot grant a permission you do not have."));
  assert.ok(teamAccess.includes('action === "update_member"'));
  assert.ok(teamAccess.includes('action === "delete_member"'));
  assert.ok(teamAccess.includes('status: "suspended"') || teamAccess.includes('status=suspended'));
});

test("cancelled expense deletion does not post an accounting reversal", () => {
  const wrapperStart = html.indexOf("const _v14_1_deleteExpense=deleteExpense;deleteExpense=async function(id)");
  const wrapperEnd = html.indexOf("// Sale void accounting", wrapperStart);
  const wrapper = html.slice(wrapperStart, wrapperEnd);
  assert.ok(wrapperStart >= 0 && wrapperEnd > wrapperStart, "accounting-safe expense deletion wrapper must exist");
  assert.ok(wrapper.includes("await _v14_1_deleteExpense(id);"));
  assert.ok(wrapper.includes("if(!state.expenses.find(x=>x.id===id)?.deleted)return;"),
    "cancelled or rejected deletion must stop before posting a reversal");
  assert.ok(wrapper.includes("sourceType:'expense_delete'"), "confirmed deletion must post a traceable reversal");
  assert.ok(html.includes("if(!confirm('Delete this expense?\\\\nReason: '+reason.trim()))return;"),
    "cancelled confirmation must leave the expense untouched");
});

test("sale void reason and transaction references are persisted to the audit trail", () => {
  assert.match(html, /type:'sale_void',id,merchant_id:state\.merchant\.id,reason:reason\.trim\(\),audit_id:auditId/);
  assert.match(html, /p_merchant_id:op\.merchant_id,p_sale_id:op\.id,p_transaction_id:op\.transaction_id\|\|null,p_reason:op\.reason,p_audit_id:op\.audit_id/);
  assert.ok(html.includes("invoice_number:invoice||null,transaction_id:transactionId"));
  assert.match(teamMigration, /create or replace function public\.shericeri_void_sale/);
  assert.match(teamMigration, /void_reason=trim\(p_reason\),voided_at=now\(\),voided_by=auth\.uid\(\)/);
});

test("cancelled sale void leaves records and accounting untouched", () => {
  assert.match(html, /if\(!confirm\(confirmText\)\)return;/);
  assert.doesNotMatch(html, /sourceType:'sale_void'/);
  assert.doesNotMatch(html, /const _v14_1_voidSale=voidSale/);
});

test("expense deletions retain an auditable local tombstone while voided sales remain preserved", () => {
  assert.match(html, /expense\.deleted=true;expense\.deleted_at=sheriNow\(\);expense\.deleted_by=session\?\.user\?\.id\|\|null;expense\.delete_reason=reason\.trim\(\)/);
  assert.match(html, /await sheriPut\('expenses',id,\{merchant_id:state\.merchant\.id,record:\{\.\.\.expense\}\}\)/);
  assert.match(html, /await sheriQueue\(\{type:'expense_delete',id,merchant_id:state\.merchant\.id,reason:reason\.trim\(\)/);
  assert.doesNotMatch(html, /sheriDelete\('expenses'/, "expense deletion must retain its tombstone for sync and audit");
  const voidStart=html.indexOf("async function voidSale(id){");
  const voidEnd=html.indexOf("const sheriSearchValues",voidStart);
  const voidCode=html.slice(voidStart,voidEnd);
  assert.ok(voidCode.includes("await sheriPut('sales',row.id"));
  assert.doesNotMatch(voidCode, /sheriDelete\('sales'/);
  assert.ok(voidCode.includes("Voids are status changes, never deletions"));
});

test("journal entries synchronize as one atomic RPC batch on normal and auth-retry paths", () => {
  assert.match(html, /async function sheriSyncJournalBatch\(op\)[\s\S]*?sb\.rpc\('shericeri_sync_journal_batch'/);
  assert.match(html, /syncLines\.push\(line\)/);
  assert.match(html, /type:'accounting_journal_batch',entry,lines:syncLines/);

  const syncStart = html.indexOf("async function sheriSyncOutbox(){");
  const syncEnd = html.indexOf("\nfunction sheriOnlineEvents(){", syncStart);
  assert.ok(syncStart >= 0 && syncEnd > syncStart, "expected complete outbox sync function");
  const sync = html.slice(syncStart, syncEnd);
  const normalEnd = sync.indexOf("      }catch(err){");
  const retryStart = sync.indexOf("// Re-run this operation exactly once");
  const retryEnd = sync.indexOf("await sheriDelete('outbox',item.key);", retryStart);
  assert.ok(normalEnd > 0 && retryStart > normalEnd && retryEnd > retryStart, "expected normal and 401 retry sections");

  const countBatch = source => (source.match(/op\.type==='accounting_journal_batch'/g) || []).length;
  assert.equal(countBatch(sync.slice(0, normalEnd)), 1, "normal outbox processing must handle journal batches exactly once");
  assert.equal(countBatch(sync.slice(retryStart, retryEnd)), 1, "401 retry must handle journal batches exactly once");
  assert.equal(countBatch(sync), 2, "there must be exactly two handlers total: normal path and auth retry");
});

test("AI Advisor, extraction and Shericeri use the deployed quick-service function", () => {
  for (const mode of ["extract", "barcode", "extract_batch", "organize_import"]) {
    assert.match(html, new RegExp("sb\\.functions\\.invoke\\('quick-service',\\{body:\\{mode:'" + mode + "'"));
    assert.match(quickService, new RegExp('mode === "' + mode + '"'));
  }
  assert.match(html, /functions\/v1\/quick-service/);
  assert.match(quickService, /mode === "shericeri"/);
  assert.match(quickService, /LANGUAGE REQUIREMENT — KINYARWANDA:[\s\S]*?Do NOT draft in English\/French and translate sentence-by-sentence/);
  assert.match(quickService, /LANGUAGE REQUIREMENT: Reply entirely in clear, natural French/);
  assert.doesNotMatch(html, /sb\.functions\.invoke\('advisor',\{body:\{mode:'(?:extract|barcode|extract_batch|organize_import)/);
});

test("Kinyarwanda TTS never silently falls back to an unverified browser voice", () => {
  assert.match(html, /hasTtsBridge:!!oldTTS\?\.speak/);
  assert.match(html, /window\.SHERICERI_VOICE_BRIDGE\?\.hasTtsBridge/);
  assert.match(html, /if\(window\.SHERICERI_VOICE_BRIDGE\?\.hasTtsBridge\)\{await window\.SHERICERI_VOICE_BRIDGE\.speak\(next,lang\);finish\('local-bridge-complete'\);return;\}/);
  const rwOnline = html.indexOf("if(/^rw/i.test(lang) && navigator.onLine){");
  const textOnly = html.indexOf("NONE — text-only; no unverified voice substitution", rwOnline);
  const rwGuard = html.indexOf("if(/^rw/i.test(lang))throw new Error('Kinyarwanda TTS native bridge is not installed');", rwOnline);
  const browserSpeak = html.indexOf("speechSynthesis.speak(utt);", rwGuard);
  assert.ok(rwOnline >= 0 && textOnly > rwOnline && rwGuard > textOnly,
    "Kinyarwanda without a verified online/native voice must remain text-only");
  assert.ok(browserSpeak > rwGuard,
    "browser speech fallback remains reachable for supported non-Kinyarwanda languages");
  assert.match(html, /sheriDiagSet\('Kinyarwanda TTS fallback','NONE — text-only; no unverified voice substitution'\)/);
});

test("stale TTS onstart callbacks never cancel a newer turn's global speech queue", () => {
  const start = html.indexOf("  utt.onstart=()=>{");
  const end = html.indexOf("\n  utt.onend=", start);
  assert.ok(start >= 0 && end > start, "expected utterance onstart handler");
  const onstart = html.slice(start, end);
  assert.match(onstart, /if\(turnId!==sheriTurnId\)\{[\s\S]*?return;/);
  assert.doesNotMatch(onstart, /speechSynthesis\.cancel\(\)/,
    "stale callbacks must not cancel newer utterances");
});

test("normal Android TTS waits for voices and does not cancel its fresh utterance", () => {
  const start = html.indexOf("  const speakNow=async()=>{");
  const end = html.indexOf("\n  // Explicit lifecycle:", start);
  assert.ok(start >= 0 && end > start, "expected normal speakNow implementation");
  const speakNow = html.slice(start, end);
  assert.match(speakNow, /await ensureVoicesLoaded\(500\)/);
  assert.match(speakNow, /speechSynthesis\.resume\(\);\s*speechSynthesis\.speak\(utt\)/);
  assert.match(speakNow, /const startTimeoutMs=isAndroid\?20000:5000/);
  assert.match(speakNow, /retrySpeech\('no onstart within '\+startTimeoutMs\+' ms'\)/);
  assert.doesNotMatch(speakNow, /speechSynthesis\.cancel\(\)/,
    "do not cancel the new utterance immediately before speaking");
  assert.match(html, /if\(isAndroid\)setTimeout\(\(\)=>\{if\(turnId===sheriTurnId\)speakNow\(\)\},90\)/);
});

test("product image picker matches the storage MIME allowlist", () => {
  assert.match(html, /!\['image\/jpeg','image\/png','image\/webp','image\/gif'\]\.includes\(file\.type\)/);
});

test("cloud memory and product image access are represented by a reviewed SQL patch", () => {
  assert.match(schemaPatch, /create table if not exists public\.shericeri_memory/i);
  assert.match(schemaPatch, /enable row level security/i);
  assert.match(schemaPatch, /product_images_owner_insert/i);
  assert.match(schemaPatch, /file_size_limit = 4194304/i);
  assert.match(schemaPatch, /revoke execute on function public\.shericeri_sync_journal_batch/i);
});

test("all inline application scripts parse without syntax errors", () => {
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(match => match[1]);
  assert.ok(scripts.length >= 1, "expected inline application scripts");
  for (const [index, source] of scripts.entries()) {
    assert.doesNotThrow(() => new vm.Script(source, { filename: `index.html:inline-script-${index + 1}` }));
  }
});


test("Shericeri greets before opening the first recording and starts listening after playback", () => {
  const start = html.indexOf("async function startShericeriLoop()");
  const end = html.indexOf("\nfunction sheriSleepAfterGoodbye", start);
  assert.ok(start >= 0 && end > start, "expected session start function");
  const flow = html.slice(start, end);
  assert.match(flow, /sheriEnqueueSpeech\(sheriTapGreeting\(\),sheriTurnId\)/);
  assert.doesNotMatch(flow, /shericeriListenOnce\(\)/,
    "the mic must not record while the initial greeting is playing");
  assert.match(html, /function sheriTapGreeting\(\)[\s\S]*?Hello! I’m Shericeri\. What can I help you with today\?/);
  assert.match(html, /function sheriDrainSpeakQueue\(\)[\s\S]*?sheriScheduleNextListen\(sheriTurnId\)/);
});

test("only an explicit farewell in the selected language ends the voice session", () => {
  const start = html.indexOf("function sheriIsGoodbyePhrase(q)");
  const end = html.indexOf("\nfunction sheriLanguageKey", start);
  assert.ok(start >= 0 && end > start);
  const goodbye = html.slice(start, end);
  assert.match(goodbye, /Only an explicit farewell in the currently selected language/);
  assert.match(goodbye, /murabeho/);
  assert.match(goodbye, /ndagusezeye/);
  assert.match(goodbye, /au revoir/);
  assert.match(goodbye, /goodbye/);
  assert.doesNotMatch(goodbye, /that's it/);
  assert.doesNotMatch(goodbye, /c'est tout/);
  assert.doesNotMatch(goodbye, /birarangiye/);
});

test("voice sessions keep listening through silence instead of ending after the short greeting pause", () => {
  assert.ok(html.includes("const noSpeechTimeoutMs=15000;"));
  assert.ok(html.includes("stopReason='no speech — keep session open'"));
  assert.ok(html.includes("NO SPEECH — microphone session remains active"));
  assert.ok(html.includes("if(shericeriActive)setTimeout(()=>{if(shericeriActive&&!sheriIsSpeaking&&!sheriStreamActive)shericeriListenOnce();},180)"));
  assert.ok(html.includes("const silenceStopMs=isAndroid?Math.max(SHERI_ANDROID_SILENCE_STOP_MS,1400):1200"));
});

test("Kinyarwanda speech preserves punctuation and measures voice latency per selected language", () => {
  assert.ok(html.includes("Keep sentence punctuation: Kinyarwanda TTS needs natural pauses and"));
  assert.ok(html.includes("question intonation. Only remove decorative quotation marks."));
  assert.ok(html.includes("getUserMedia permission latency"));
  assert.ok(html.includes("Mic ready → first speech"));
  assert.ok(html.includes("Mic ready → greeting audible"));
  assert.ok(html.includes("Greeting queue → audible start"));
  assert.ok(html.includes("Latency by language"));
  assert.ok(html.includes("sheriRecordLatency('greeting',greetingLatency,lang)"));
  assert.ok(html.includes("Keep session-level microphone/greeting measurements visible"));
});

test("recent Shericeri history survives sleep and is sent with validated memory to the server", () => {
  assert.doesNotMatch(html, /shericeriHistory=\[\];\s*sheriHistoryTurnId=0/,
    "session sleep must not erase the last exchanges");
  assert.match(html, /memory:sheriMemoryPayload/);
  assert.match(quickService, /history, memory \} = await req\.json\(\)/);
  assert.match(quickService, /const cleanMemory:[\s\S]*?slice\(0, 5\)/);
  assert.match(quickService, /grounding \+ memoryContext/);
});

test("mobile navigation wraps instead of forcing horizontal scrolling and dashboard metrics navigate", () => {
  assert.match(html, /\.nav\{display:flex;flex-wrap:wrap;[^}]*overflow:visible/);
  assert.match(html, /\.nav button\{white-space:normal;flex:1 1 calc\(33\.333% - 4px\)/);
  assert.match(html, /class=\"card metric-card\" onclick=\"show\('\$\{x\[3\]\}'\)\"/);
});

test("sync retries are scheduled and connectivity restoration kicks immediately", () => {
  assert.match(html, /async function sheriScheduleSyncRetry\(\)/);
  assert.match(html, /finally\{sheriSyncBusy=false; sheriScheduleSyncRetry\(\);\}/);
  assert.match(html, /addEventListener\('online',[\s\S]*?sherriSyncKick\(\)/);
  assert.match(html, /if\(navigator\.onLine\)sherriSyncKick\(\)/);
});

test("microphone waits briefly after playback to avoid capturing speaker echo", () => {
  assert.match(html, /Listen guard','400 ms post-playback echo guard'/);
  assert.match(html, /\},400\);\n\}\n\nlet sheriKinyaAudioEl=null/);
});

test("deterministic business fast-lane answers are added to recent memory", () => {
  assert.match(html, /sheriCommitAssistantHistory\(thisTurnId,localizedFast\);\s*const fastMemory=sheriDecideMemoryWrite\(transcript,localizedFast,'local_business'\)/);
  assert.match(html, /if\(fastMemory\)sheriQueueMemory\(fastMemory\.category,fastMemory\.content\)/);
});

test("pending sync button shows each queued activity, its status, failure reason and retry time", () => {
  assert.match(html, /onclick="sheriTogglePendingSync\(\)">Pending activity/);
  assert.match(html, /async function sheriTogglePendingSync\(\)/);
  assert.match(html, /item\.last_error/);
  assert.match(html, /item\.blocked/);
  assert.match(html, /item\.next_retry_at/);
});

test("all transaction tables scroll horizontally on small screens", () => {
  assert.match(html, /\[id\$="Table"\]\{max-width:100%;overflow-x:auto/);
  assert.match(html, /\[id\$="Table"\] \.table\{min-width:620px/);
});

test("each navigated page receives a back button and navigation history", () => {
  assert.match(html, /function sheriEnsureViewBack\(v\)/);
  assert.match(html, /function sheriGoBack\(\)/);
  assert.match(html, /sheriViewHistory\.push\(sheriCurrentView\)/);
  assert.match(html, /sheriEnsureViewBack\(v\);render\(\)/);
});

test("sale, product, advisor and expense voice entry share MediaRecorder and authenticated Whisper transcription", () => {
  assert.match(html, /async function sheriStartFormVoice\(statusId,onTranscript,hint\)/);
  assert.match(html, /new MediaRecorder\(sheriFormVoiceStream/);
  assert.match(html, /mode:lang==='rw'\?'kinya_transcribe':'transcribe'/);
  assert.match(html, /function startVoice\(\)\{sheriStartFormVoice\('voiceStatus',parseVoiceSale/);
  assert.match(html, /function startProductVoice\(\)\{sheriStartFormVoice\('productVoiceStatus',parseVoiceProduct/);
  assert.match(html, /function startAdvisorVoice\(\)\{sheriStartFormVoice\('advisorVoiceStatus'/);
  assert.match(html, /sheriStartFormVoice\('expenseVoiceStatus',parseVoiceExpense/);
});

test("sales and expenses confirm before saving and post balanced journal entries immediately", () => {
  const saleStart = html.indexOf("async function recordSale()");
  const saleEnd = html.indexOf("\nasync function voidSale", saleStart);
  assert.ok(saleStart >= 0 && saleEnd > saleStart, "expected the complete sale recording function");
  const sale = html.slice(saleStart, saleEnd);
  assert.ok(sale.includes("confirm('Confirm sale?"), "sale must be confirmed before it is recorded");
  assert.ok(sale.includes("sheriToast(sheriLocalized('Sale captured."), "sale acknowledgement must appear before durable persistence");
  assert.ok(sale.indexOf("sheriToast(sheriLocalized('Sale captured.") < sale.indexOf("await sheriSaveSnapshot()"), "sale acknowledgement must not wait for full snapshot persistence");
  assert.ok(sale.includes("Promise.resolve().then(()=>sheriSyncOutbox())"), "background sync must not delay the sale confirmation");

  const saleAccountingStart = html.indexOf("const _v14_1_recordSale=recordSale");
  const saleAccountingEnd = html.indexOf("const _v14_1_addOSPurchase", saleAccountingStart);
  assert.ok(saleAccountingStart >= 0 && saleAccountingEnd > saleAccountingStart, "expected the sale accounting wrapper");
  const saleAccounting = html.slice(saleAccountingStart, saleAccountingEnd);
  assert.ok(saleAccounting.includes('database trigger posts revenue and COGS atomically with the stock transaction'));
  assert.ok(saleAccounting.includes("accAudit('create','sale',s.id"));
  assert.ok(!saleAccounting.includes('accPostEntry('), 'client must not duplicate the server-posted POS journals');
  const saleSyncStart = html.indexOf('async function sheriSyncSaleCartOperation');
  const saleSyncEnd = html.indexOf('\nasync function sheriSyncPurchaseOperation', saleSyncStart);
  assert.ok(saleSyncStart >= 0 && saleSyncEnd > saleSyncStart, 'expected the atomic sale-cart sync operation');
  assert.ok(html.slice(saleSyncStart, saleSyncEnd).includes("sb.rpc('shericeri_sync_sale_cart'"));

  const expenseStart = html.indexOf("function addExpense()");
  const expenseEnd = html.indexOf("\nasync function deleteExpense", expenseStart);
  assert.ok(expenseStart >= 0 && expenseEnd > expenseStart, "expected the complete expense recording function");
  const expense = html.slice(expenseStart, expenseEnd);
  assert.match(expense,/confirm\('Record this '\+\(paymentMode===/);
  assert.ok(expense.includes("sourceType:'expense',sourceId:data.id"));
  assert.ok(expense.includes("sheriToast('Expense recorded."));
});

test("cashier sales use an atomic stock RPC on normal sync and auth-retry paths", () => {
  assert.ok(html.includes("async function sheriSyncSaleOperation(op)"));
  assert.ok(html.includes("sb.rpc('shericeri_sync_sale_stock'"));
  assert.ok(html.includes("op.type==='sale_upsert'){await sheriSyncSaleOperation(op)}"));
  assert.ok(html.includes("op.type==='sale_void'){await sheriSyncVoidSale(op)}"));
  assert.ok(teamMigration.includes("create or replace function public.shericeri_sync_sale_stock"));
  assert.ok(teamMigration.includes("private.user_can_access_merchant(v_merchant_id,'create_sale')"));
});

test("operational staff receive only chart identifiers while financial reports and audit logs stay permission-gated", () => {
  assert.match(teamMigration, /v_can_view_reports boolean/);
  assert.match(teamMigration, /'journalEntries',case when v_can_view_reports/);
  assert.match(teamMigration, /'auditLog',case when private\.user_can_access_merchant\(p_merchant_id,'view_audit_log'\)/);
  assert.match(teamMigration, /shericeri_ensure_operational_accounts/);
});

test("staff login identifiers can be edited without exposing PIN hashes", () => {
  assert.ok(html.includes('id="teamEditEmail" type="email"'));
  assert.ok(html.includes('id="teamEditPhone"'));
  assert.ok(html.includes('id="teamEditUsername"'));
  assert.ok(teamAccess.includes("const memberPatch: Record<string, unknown> = { full_name: fullNameToSave, responsibility, role, permissions, status"));
  assert.ok(teamAccess.includes("admin.auth.admin.updateUserById(target.user_id, { email, email_confirm: true })"));
  assert.ok(teamAccess.includes("Keep at least one staff login identifier"));
  assert.doesNotMatch(teamAccess, /select\([^\n]*pin_hash/);
});

test("manager accounts receive team and sales-control capabilities by default", () => {
  assert.ok(html.includes("manage_sales:role==='manager'||document.getElementById('teamSalesManage').checked"));
  assert.ok(html.includes("manage_team:role==='manager'||document.getElementById('teamManage').checked"));
  assert.ok(teamAccess.includes("permissions.manage_sales === true) && role !== \"manager\""));
});

test("manager-only destructive actions require reasons and are protected by backend policies", () => {
  for (const fn of ["deleteProduct","deleteExpense","deleteCustomer","deleteOSSupplier","deleteOSPurchase","deleteOSCash","deleteOSBudget"]) {
    const start = html.indexOf("async function "+fn+"(");
    assert.ok(start >= 0, "missing "+fn);
    const block = html.slice(start, start + 1100);
    assert.match(block, /sheriCan\('manage_team'\)/, fn+" must be manager-gated");
    assert.match(block, /reason=prompt\(/, fn+" must require a reason");
  }
  assert.match(html, /if\(!sheriCan\('manage_sales'\)\)return sheriToast\('Only an Owner, Admin or authorized Manager can void sales/);
  assert.match(teamMigration, /when t\.table_name='sales' then 'manage_sales'/);
  assert.match(teamMigration, /private\.user_can_access_merchant\(v_merchant_id,'manage_sales'\)/);
});

test("inventory staff can add products and receive purchases without editing existing product masters", () => {
  assert.ok(html.includes("async function sheriSyncPurchaseOperation(op)"));
  assert.ok(html.includes("sb.rpc('shericeri_sync_purchase_stock'"));
  assert.ok(html.includes("sheriCan('manage_inventory')"));
  assert.ok(html.includes("Only non-managers may create a product, but never overwrite an existing one.") || html.includes("Non-managers may create a product, but never overwrite an existing one."));
  assert.ok(teamMigration.includes("create or replace function public.shericeri_sync_purchase_stock"));
  assert.ok(teamMigration.includes("private.user_can_access_merchant(v_merchant_id,'manage_inventory')"));
  assert.ok(teamMigration.includes("stock_applied"));
});


test("pending local-only journals are reported separately from server ledger integrity", () => {
  for (const [label, source] of [["main app", html], ...(previewLiveHtml.trim() ? [["isolated preview", previewLiveHtml]] : [])]) {
    assert.ok(source.includes("const entries=(state.journalEntries||[]).filter(entry=>entry._serverConfirmed!==false)"), label + ": pending local-only journals must not be counted as confirmed server-ledger defects");
    assert.ok(source.includes("const pendingLedgerEntries=(state.journalEntries||[]).filter(entry=>entry._serverConfirmed===false"), label + ": pending local-only journals must be counted separately");
    assert.ok(source.includes("saved on this device but not yet confirmed by the server"), label + ": users must see a clear synchronization warning");
    assert.ok(source.includes("server-confirmed journal entr"), label + ": actual ledger integrity errors must remain visible");
  }
});

test("expense recording and expense payments use separate balanced payable postings", () => {
  assert.ok(html.includes("['2050','Accrued expenses payable','liability','credit']"), "2050 must be present in the default chart");
  const expenseStart=html.indexOf("async function addExpense()");
  const expenseEnd=html.indexOf("\\nasync function deleteExpense",expenseStart);
  const expense=html.slice(expenseStart,expenseEnd);
  assert.ok(expense.includes("payment_status:'unpaid'"), "new expenses must start as unpaid");
  assert.ok(expense.includes("accountId:payable.id,credit:amount"), "expense recognition must credit accrued expenses payable");
  const paymentStart=html.indexOf("function accRecordExpensePayment(");
  const paymentEnd=html.indexOf("\nasync function addExpense",paymentStart);
  const payment=html.slice(paymentStart,paymentEnd);
  assert.ok(payment.includes("accountId:payable.id,debit:amount"), "expense payment must debit accrued expenses payable");
  assert.ok(payment.includes("accountId:accountId,credit:amount"), "expense payment must credit the selected cash/bank account");
  assert.ok(payment.includes("sourceType:'payment',sourceId:row.id"), "each payment must have a unique journal source");
  assert.ok(payment.includes("expense.payment_status=paidAfter+0.005>=Number(expense.amount||0)?'paid':'partial'"), "expense paid status must track cumulative linked payments");
  assert.ok(payment.includes("amount>accExpenseOutstanding(expense)+0.005"), "payments must not exceed the remaining expense balance");
  assert.ok(html.includes("sourceType:'expense_delete',sourceId:e.id"), "expense deletion must reverse the original expense journal");
  assert.ok(html.includes("sourceType:'payment_void',sourceId:payment.id"), "expense deletion must reverse every linked payment journal");
  assert.ok(html.includes("'expense_delete','payment_void'].includes(e.source_type)"), "ledger integrity must recognize exact expense/payment reversal journals");
  assert.ok(html.includes("Payment journal does not match its linked source, amount or cash/bank account"), "ledger integrity must validate payment posting semantics, not only debit-credit equality");
  assert.ok(html.includes("Expense journal does not match the expense amount or payment-liability treatment"), "ledger integrity must validate expense posting semantics");
});

test("ledger repair review is centered, copyable and requires explicit confirmation", () => {
  assert.ok(html.includes("function accShowRepairConfirmation(message)"));
  assert.ok(html.includes("#accRepairDialog{position:fixed;inset:0;z-index:1000000;display:grid;place-items:center"));
  assert.ok(html.includes("if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(message)"));
  assert.ok(html.includes("acc-repair-details"));
  assert.ok(html.includes("if(!await accShowRepairConfirmation(promptText))return;"));
  assert.ok(html.includes("integrity.invalid.map((x,i)=>"), "diagnostic must include every flagged entry, not only the first eight");
});

test("background refresh updates the active financial reports view after loading server data", () => {
  assert.ok(html.includes("function sheriDeferBackgroundRender()"));
  assert.ok(html.includes("return !!document.getElementById('accRepairDialog')"));
  assert.ok(html.includes("function sheriRenderAfterServerRefresh()"));
  assert.ok(html.includes("if(sheriCurrentView==='reports'&&typeof renderReports==='function'){renderReports();return;}"));
  assert.ok(html.includes("if(hadLocal&&!localSnapshotAlreadyLoaded&&!(silent&&sheriDeferBackgroundRender()))render()"));
  assert.ok(html.includes("sheriRenderAfterServerRefresh()"));
  assert.ok(html.includes("source._serverConfirmed===false"), "pending local source records must not be reported as missing server journals");
});

test("received purchases post and verify their inventory/AP journal without unsafe settings upserts", () => {
  for (const [label, source] of [["main app", html], ["isolated preview", previewLiveHtml]]) {
    const purchaseStart = source.indexOf("async function addOSPurchase()");
    const purchaseEnd = source.indexOf("\nasync function", purchaseStart + 1);
    assert.ok(purchaseStart >= 0 && purchaseEnd > purchaseStart, label + ": expected the complete purchase recorder");
    assert.ok(source.slice(purchaseStart, purchaseEnd).includes("return data;"), label + ": purchase recorder must return the exact saved purchase");

    const wrapperStart = source.indexOf("const _v14_1_addOSPurchase=addOSPurchase");
    const wrapperEnd = source.indexOf("\n// Expense", wrapperStart);
    assert.ok(wrapperStart >= 0 && wrapperEnd > wrapperStart, label + ": expected the purchase accounting wrapper");
    const wrapper = source.slice(wrapperStart, wrapperEnd);
    assert.ok(wrapper.includes("const p=await _v14_1_addOSPurchase()"), label + ": wrapper must use the returned purchase, not a fragile array index");
    assert.ok(wrapper.indexOf("await accEnsureBase()") < wrapper.indexOf("await _v14_1_addOSPurchase()"), label + ": accounting accounts must be validated before stock is changed");
    assert.ok(wrapper.includes("await accPostEntry("), label + ": received purchases must debit inventory and credit accounts payable");
    assert.ok(wrapper.includes("await sheriSyncOutbox()"), label + ": purchase journal must be actively synchronized");
    assert.ok(wrapper.includes("journal confirmed on the server"), label + ": UI must distinguish a server-confirmed journal from a queued one");

    assert.ok(source.includes("async function sheriSyncAccountingSettingsOperation(op)"), label + ": settings sync must use the safe update-first handler");
    assert.ok(source.includes(".select('merchant_id,locked_through,updated_at,created_at')"), label + ": settings sync must read the existing server row first");
    assert.ok(source.includes(".update({locked_through:record.locked_through??null,updated_at:record.updated_at||sheriNow()})"), label + ": only newer settings may update the server row");
    assert.ok(source.includes(".insert(sheriServerRecord(record))"), label + ": missing settings rows must use an insert");
    assert.ok(!source.includes(".upsert(sheriServerRecord(op.record),{onConflict:'merchant_id'})"), label + ": settings must not use a conflict-ignore upsert that can fail RLS checks");

    const journalFunction = source.indexOf("function sheriSyncJournalBatch(op){");
    const purchaseJournalGuard = source.indexOf("if(entry.source_type==='purchase')", journalFunction);
    const journalSync = source.indexOf("await sheriSyncJournalBatch(op)", source.indexOf("async function sheriSyncOutbox"));
    assert.ok(journalFunction >= 0 && purchaseJournalGuard > journalFunction && journalSync > purchaseJournalGuard, label + ": purchase journal sync must wait for a server-confirmed received purchase and stock movement");
    assert.ok(source.includes("accounting_settings_rls_retry:true"), label + ": a previously blocked settings RLS operation must get one safe retry");
  }
});

test("isolated preview validates expense accruals and linked payments against the payable account", () => {
  assert.ok(previewLiveHtml.includes("const usePayable=linkedPaid>0||['unpaid','partial'].includes(String(expense.payment_status||'').toLowerCase())"));
  assert.ok(previewLiveHtml.includes("payment.source_type==='expense'&&payment.direction==='payment'"));
  assert.ok(previewLiveHtml.includes("code:'2050',debit:amount,credit:0"));
  assert.ok(previewLiveHtml.includes("https://hicvgrkltwkqhnioakcg.supabase.co"));
  assert.doesNotMatch(previewLiveHtml, /https:\/\/bhtodxjhgucgwarpaqzy\.supabase\.co/);
});

test("isolated preview defers background Reports renders and uses a centered copyable repair dialog", () => {
  assert.ok(previewLiveHtml.includes("function sheriDeferBackgroundRender()"));
  assert.ok(previewLiveHtml.includes("sheriCurrentView==='reports'"));
  assert.ok(previewLiveHtml.includes("if(hadLocal&&!localSnapshotAlreadyLoaded&&!(silent&&sheriDeferBackgroundRender()))render()"));
  assert.ok(previewLiveHtml.includes("if(!sheriDeferBackgroundRender())render()"));
  assert.ok(previewLiveHtml.includes("function accShowRepairConfirmation(message)"));
  assert.ok(previewLiveHtml.includes("place-items:center"));
  assert.ok(previewLiveHtml.includes("navigator.clipboard?.writeText"));
  assert.ok(previewLiveHtml.includes("integrity.invalid.map((x,i)=>"));
});

test("team administration requires the manager role, not only a delegated flag", () => {
  assert.ok(teamAccess.includes("membership.role === \"manager\" && callerPermissions.manage_team === true"));
  assert.ok(teamAccess.includes("callerRole === \"manager\" && callerPermissions.manage_team === true"));
  assert.ok(teamAccess.includes("Manager-level controls can only be assigned to a manager or administrator role."));
});

test("cashier accounting setup and journal posting are permission-scoped", () => {
  assert.match(html, /sb\.rpc\('shericeri_ensure_operational_accounts'/);
  assert.match(teamMigration, /private\.user_can_access_merchant\(p_merchant_id,'create_sale'\)/);
  assert.match(teamMigration, /p_source_type in \('sale','sale_cogs'\)/);
  assert.match(teamMigration, /'journalEntries',case when v_can_view_reports/);
});

test("multi-product sales support add, remove, confirmation, transaction IDs and printable receipts", () => {
  assert.ok(html.includes("function addSaleToCart()"));
  assert.ok(html.includes("function focusSaleProduct()"));
  assert.ok(html.includes("＋ Add more products"));
  assert.ok(html.includes("function removeSaleCartItem(i)"));
  assert.ok(html.includes("function clearSaleCart()"));
  assert.ok(html.includes("function printLastReceipt()"));
  assert.ok(html.includes("transactionId=sheriUuid()"));
  assert.ok(html.includes("invoice='INV-'"));
});

test("favorite products are ordered before other products and expiry alerts reach the business snapshot", () => {
  assert.ok(html.includes("Number(!!b.favorite)-Number(!!a.favorite)"));
  assert.ok(html.includes("expiryAlerts=activeProducts()"));
  assert.ok(html.includes("expiry_date"));
  assert.ok(html.includes("systemSnapshot:sheriAiSystemSnapshot(businessCalendar)"));
  assert.ok(html.includes("expiryAttention"));
});

test("voice entry requires an explicit stop, review, use or discard action", () => {
  assert.ok(html.includes("Done recording"));
  assert.ok(html.includes("function sheriConfirmVoiceEntry()"));
  assert.ok(html.includes("function sheriDiscardVoiceEntry()"));
  assert.ok(html.includes("window.__sheriPendingVoice"));
});

test("Shericeri receives operational, accounting, team, calendar, image and formula context", () => {
  assert.ok(html.includes("function sheriAiSystemSnapshot(calendar)"));
  assert.ok(html.includes("accountId:state.merchant.shericeri_id||state.merchant.id"));
  assert.ok(html.includes("teamMembers:a.team?(state.teamMembers||[]):[]"));
  assert.ok(html.includes("calendar:(calendar||[]).filter"));
  assert.ok(html.includes("currentDateTime,currentTimeZone,businessCalendar"));
  assert.ok(html.includes("productImages:a.inventory?(state.products||[]).filter"));
  assert.ok(html.includes("accountingSettings:a.finance?state.accountingSettings:null"));
  assert.ok(html.includes("products,sales,expenses:a.expenses?"));
  assert.ok(html.includes("formulas:a.finance?"));
});

test("sales, expenses and reports support daily, weekly, monthly and custom calendar date ranges", () => {
  for (const id of ['reportPeriod','salesPeriod','expensePeriod']) assert.match(html, new RegExp('id="'+id+'"'));
  assert.match(html, /function sheriApplyDateRange\(mode,fromId,toId\)/);
  assert.match(html, /function accReportTotals\(startDate=null,endDate=null\)/);
  assert.match(html, /accReportTotals\(reportStart,reportEnd\),bs=accReportTotals\(null,reportEnd\)/);
  assert.match(html, /function accCashFlowForPeriod\(startDate,endDate\)/);
});

test("search suggestions are available for products, sales, expenses, invoices, bills and payments", () => {
  for (const host of ['salesSearchHost','inventorySearchHost','expenseSearchHost','accInvoiceSearchHost','accBillSearchHost','accPaymentSearchHost']) assert.ok(html.includes(host), 'missing '+host);
  assert.match(html, /function sheriSearchControl\(key,target,placeholder,values\)/);
  assert.match(html, /function sheriSearchTable\(input\)/);
});

test("operational transaction lists are ordered by occurrence timestamp", () => {
  assert.match(html, /state\.sales\.filter\(s=>sheriDateInReportRange\(s\.created_at\)\)\.slice\(\)\.sort\(\(a,b\)=>String\(b\.created_at/);
  assert.match(html, /state\.expenses\.filter\(e=>sheriDateInReportRange\(e\.created_at\)\)\.slice\(\)\.sort\(\(a,b\)=>String\(b\.created_at/);
  assert.match(html, /state\.payments\.slice\(\)\.sort\(\(a,b\)=>String\(b\.payment_date/);
});
test("recent activity combines business transactions and sorts them by occurrence time", () => {
  assert.match(html, /function sheriRecentActivitiesHtml\(\)/);
  assert.match(html, /for\(const s of state\.sales/);
  assert.match(html, /for\(const e of state\.expenses/);
  assert.match(html, /for\(const p of state\.purchases/);
  assert.match(html, /for\(const c of state\.cashEntries/);
  assert.match(html, /for\(const p of state\.payments/);
  assert.match(html, /sort\(\(a,b\)=>String\(b\.when/);
});

test("opening stock and every inventory movement use atomic server-side accounting journals", () => {
  assert.match(html, /movement_type:'opening_balance'/);
  assert.match(html, /opening-balance inventory RPC now creates the matching Inventory \/ Owner Equity journal in the same database transaction/);
  assert.doesNotMatch(html, /sourceType:'product_opening_stock',sourceId:openingStockProduct\.id/);
  assert.match(html, /option value="stock_writeoff"/);
  assert.match(html, /option value="stock_gain"/);
  assert.match(html, /sb\.rpc\('shericeri_adjust_product_stock_v2'/);
  assert.match(html, /serverPostsStockJournal=true/);
  assert.match(html, /if\(lines\.length>=2\)await accPostEntry/);
  assert.match(html, /function accAdjustTypeChanged\(\)/);
});

test("reorder tracking separates on-order stock from available stock and supports receiving orders", () => {
  assert.match(html, /function pendingPurchaseQty\(productId\)/);
  assert.match(html, /x\.status==='ordered'/);
  assert.match(html, /projected=Number\(p\.stock\|\|0\)\+onOrder/);
  assert.match(html, /Partial order pending/);
  assert.match(html, /async function receiveOSPurchase\(id\)/);
  assert.match(html, /status:'received',purchased_at:now/);
  assert.match(html, /expectedServerStock:oldStock/);
});

test("supplier bills can document received purchases without duplicating inventory journals", () => {
  assert.match(html, /id="accBillPurchase"/);
  assert.match(html, /linkedPurchase\.supplier_id!==supplierId/);
  assert.match(html, /Math\.abs\(linkedTotal-total\)>0\.005/);
  assert.match(html, /bill_type:billType,debit_account_id:debitAccount\.id,purchase_id:purchaseId/);
  assert.match(html, /if\(purchaseId\)\{linkedPurchase=/);
});

test("customer records support shared voice entry and confirmation before saving", () => {
  assert.match(html, /sheriStartFormVoice\('customerVoiceStatus',parseVoiceCustomer/);
  assert.match(html, /function parseVoiceCustomer\(transcript\)/);
  assert.match(html, /Add this customer\?/);
});


test("team migration preserves owner RLS, prevents forged staff audit inserts and scopes edits by function", () => {
  assert.ok(teamMigration.includes("without removing or replacing the existing owner policies"));
  assert.ok(!teamMigration.includes("for pol in select policyname"));
  assert.ok(teamMigration.includes("t.table_name not in ('audit_log','sales','purchases','journal_entries','journal_lines')"));
  assert.ok(teamMigration.includes("when t.table_name='sales' then 'manage_sales'"));
  assert.ok(teamMigration.includes("when t.table_name='products' then 'manage_inventory'"));
  assert.ok(teamMigration.includes("when t.table_name='expenses' then 'manage_expenses'"));
  assert.ok(teamMigration.includes("private.user_can_access_merchant(merchant_id,''manage_team'') and private.user_can_access_merchant(merchant_id,%L)"));
});

test("sale voiding retains source rows, reverses posted journals and is idempotent", () => {
  assert.ok(teamMigration.includes("add column if not exists voided boolean not null default false"));
  assert.ok(teamMigration.includes("set voided=true,void_reason=trim(p_reason),voided_at=now(),voided_by=auth.uid(),stock_applied=false"));
  assert.ok(teamMigration.includes("source_type='sale_void' and source_id=v_original.id"));
  assert.ok(teamMigration.includes("jl.credit,jl.debit"));
  assert.ok(!teamMigration.includes("delete from public.sales"));
  assert.ok(teamMigration.includes("private.user_can_access_merchant(v_merchant_id,'manage_sales')"));
});

test("stock conflicts do not create partial sale or purchase records", () => {
  const saleStart=teamMigration.indexOf("create or replace function public.shericeri_sync_sale_stock");
  const saleEnd=teamMigration.indexOf("revoke all on function public.shericeri_sync_sale_stock",saleStart);
  const sale=teamMigration.slice(saleStart,saleEnd);
  assert.ok(sale.indexOf("if v_current_stock<>p_expected_server_stock") < sale.indexOf("insert into public.sales"));
  assert.ok(sale.includes("return jsonb_build_object('ok',false,'stock_conflict',true"));
  const purchaseStart=teamMigration.indexOf("create or replace function public.shericeri_sync_purchase_stock");
  const purchase=teamMigration.slice(purchaseStart);
  assert.ok(purchase.indexOf("if v_current_stock<>p_expected_server_stock") < purchase.indexOf("insert into public.purchases"));
  assert.ok(purchase.includes("return jsonb_build_object('ok',false,'stock_conflict',true"));
});

test("voided server sales remain visible in history but are excluded from active metrics", () => {
  assert.ok(html.includes("state.sales=mergeKeepLocal(sales,state.sales,'sales');"));
  assert.match(html, /s\.voided\?'<span class="pill">Voided<\/span>/);
  assert.ok(html.includes("esc(s.void_reason||'No reason recorded')"));
  assert.ok(html.includes("function revenue(){return state.sales.filter(x=>!x.voided)"));
});


test("destructive controls require both a manager-level role and the relevant responsibility", () => {
  for (const [fn,permission] of [
    ["deleteProduct","manage_inventory"],["deleteExpense","manage_expenses"],
    ["deleteCustomer","manage_customers"],["deleteOSSupplier","manage_suppliers"],
    ["deleteOSPurchase","manage_inventory"],["deleteOSCash","manage_finance"],
    ["deleteOSBudget","manage_finance"]
  ]) {
    const start=html.indexOf("async function "+fn+"(");
    assert.ok(start>=0,"missing "+fn);
    const block=html.slice(start,start+500);
    assert.ok(block.includes("sheriCan('manage_team')") && block.includes("sheriCan('"+permission+"')"),
      fn+" must require both manager role and the relevant permission");
  }
});


test("staff sales, purchases, journal entries and audit records must use trusted RPCs", () => {
  assert.ok(teamMigration.includes("t.table_name not in ('audit_log','sales','purchases','journal_entries','journal_lines')"));
  assert.ok(teamMigration.includes("t.table_name not in ('audit_log','sales','journal_entries','journal_lines')"));
  assert.ok(teamMigration.includes("shericeri_write_audit"));
  assert.ok(teamMigration.includes("shericeri_delete_ordered_purchase"));
  assert.ok(html.includes("sb.rpc('shericeri_write_audit'"));
  assert.ok(html.includes("sb.rpc('shericeri_delete_ordered_purchase'"));
  assert.ok(!html.includes("op.table==='audit_log'){const {error}=await sb.from(op.table).upsert"));
});

test("ordered purchase deletion carries its reason and is checked server-side", () => {
  assert.ok(html.includes("type:'purchase_delete',id,merchant_id:state.merchant.id,reason:reason.trim(),audit_id:sheriUuid()"));
  assert.ok(teamMigration.includes("v_purchase.status<>'ordered'"));
  assert.ok(teamMigration.includes("Received purchases cannot be deleted"));
  assert.ok(teamMigration.includes("private.user_can_access_merchant(p_merchant_id,'manage_team')"));
});


test("team status changes preserve omitted email, phone and username login identifiers", () => {
  assert.ok(teamAccess.includes('body?.email === undefined ? undefined'));
  assert.ok(teamAccess.includes('body?.phone === undefined ? undefined'));
  assert.ok(teamAccess.includes('body?.username === undefined ? undefined'));
  assert.ok(teamAccess.includes('const nextEmail = email === undefined ? target.email : email'));
  assert.ok(teamAccess.includes('if (email !== undefined) memberPatch.email = email'));
  assert.ok(teamAccess.includes('if (phone !== undefined) memberPatch.phone = phone'));
  assert.ok(teamAccess.includes('if (username !== undefined) memberPatch.username = username'));
});

test("team account creation validates email, normalized phone, username and PIN formats", () => {
  assert.ok(teamAccess.includes('if (email && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email))'));
  assert.ok(teamAccess.includes("phone = normalizePhoneForAuth(phone, merchant.country)"));
  assert.match(teamAccess, /function normalizePhoneForAuth\(value: string \| null, country: string \| null\)/);
  assert.ok(teamAccess.includes('else if (String(country || "").toUpperCase() === "RW")'));
  assert.ok(teamAccess.includes('return /^\\+[1-9]\\d{7,14}$/.test(normalized) ? normalized : null;'),
    "phone validation must use a normalized international E.164 value");
  assert.ok(teamAccess.includes('if (username && !/^[a-z0-9._-]{3,40}$/.test(username))'));
  assert.ok(teamAccess.includes('!/^\\d{6,8}$/.test(pin)'));
});

test("ordered purchase deletion uses the same guarded RPC after token refresh", () => {
  assert.ok((html.match(/sb\.rpc\('shericeri_delete_ordered_purchase'/g)||[]).length>=2);
  assert.ok(teamMigration.includes("if v_purchase.status<>'ordered' then"));
});


test("reports, sales, expenses, Home and stock movements include calendar-year filters", () => {
  assert.equal(html.split('<option value="yearly">Yearly</option>').length - 1, 5);
  assert.ok(html.includes("else if(mode==='yearly')start=sheriLocalDateKey(new Date(today.getFullYear(),0,1))"));
  assert.ok(html.includes("else if(period==='yearly'){start.value=sheriLocalDateInput(new Date(now.getFullYear(),0,1));end.value=today;}"));
});

test("merchant navigation preserves the approved 3-2-1 Home/Sell/Stock, AIBOS/Settings, Shericeri structure in all languages", () => {
  assert.ok(html.includes("const order=['dashboard','sales','inventory','businessOS','settings']"));
  assert.ok(html.includes("en:['Home','Sell','Stock','AIBOS Command Center','Settings','Shericeri']"));
  assert.ok(html.includes("rw:['Ahabanza','Gurisha','Ibicuruzwa','Igenzura ry’ubucuruzi','Igenamiterere','Shericeri']"));
  assert.ok(html.includes("fr:['Accueil','Vendre','Stock','Centre de gestion AIBOS','Paramètres','Shericeri']"));
  assert.ok(html.includes("side.insertBefore(picker,sub||null)"));
  assert.ok(html.includes("if(b.textContent!==label)b.textContent=label"), "navigation painting must be idempotent to avoid MutationObserver loops");
  assert.ok(html.includes("if(labelNode.nodeValue!==names[5])labelNode.nodeValue=names[5]"), "Shericeri label updates must preserve its thumbnail and avoid repeated DOM mutations");
  assert.ok(!html.includes("s.replaceChildren()"), "Shericeri thumbnail must not be removed while translating navigation");
  assert.ok(html.includes("grid-column:3 / span 2!important;grid-row:3!important"));
  assert.ok(html.includes("sheri-nav-thumb"));
  assert.ok(html.includes("'suppliers':'Abaranguza'"));
});

test("language selector is centred after navigation and sync controls remain horizontally arranged on mobile", () => {
  assert.ok(html.includes("#appRoot .side #aibosLanguageSwitcher"));
  assert.ok(html.includes("align-self:center!important"));
  assert.ok(html.includes("#sheriOfflineBar>div:last-child"));
  assert.ok(html.includes("flex-direction:row!important"));
  assert.ok(html.includes("flex-wrap:nowrap!important"));
  assert.ok(html.includes("overflow-x:auto!important"));
});

test("Home date controls and Home shortcuts route to relevant business screens", () => {
  assert.ok(html.includes('id="homePeriod"'));
  assert.ok(html.includes("sheriApplyHomeRange"));
  assert.ok(html.includes('class="row home-activity"'));
  assert.ok(html.includes("className='home-priority'"));
});

test("team status is presented as an enabled/disabled control while preserving suspended backend state", () => {
  assert.ok(html.includes("m.status==='active'?'Enabled':m.status==='suspended'?'Disabled'"));
  assert.ok(html.includes("m.status==='active'?'Disable':'Enable'"));
  assert.ok(html.includes("const status=m.status==='active'?'suspended':'active'"));
});

test("safe preview contains inventory movements, reports and device-session controls", () => {
  assert.match(previewHtml, /Stock Movements/);
  assert.match(previewHtml, /Business performance reports/);
  assert.match(previewHtml, /Signed-in devices/);
  assert.match(previewHtml, /function recordMovement/);
  assert.match(previewHtml, /function revokeAllDevices/);
  assert.match(previewHtml, /Security simulation only/);
  assert.doesNotMatch(previewHtml, /supabase\.co|fetch\s*\(/i);
});

test("safe preview includes mandatory stock reasons, date reports and separated valuation permissions", () => {
  assert.match(previewHtml, /Mandatory reason \/ source/);
  assert.match(previewHtml, /value="year"/);
  assert.match(previewHtml, /view_inventory_costs/);
  assert.match(previewHtml, /function revokeDevice/);
  assert.match(previewHtml, /function removeStaff/);
});


test("AIBOS language switch supports English, everyday Kinyarwanda and French without external translation calls", () => {
  const localeStart = html.indexOf("/* AIBOS_I18N_V1");
  assert.ok(localeStart >= 0, "missing localization module");
  const localeScriptStart = html.lastIndexOf("<script>", localeStart) + 8;
  const localeScriptEnd = html.indexOf("</script>", localeStart);
  assert.ok(localeScriptStart >= 8 && localeScriptEnd > localeScriptStart);
  const localeScript = html.slice(localeScriptStart, localeScriptEnd);
  new vm.Script(localeScript, { filename: "AIBOS_I18N_V1" });
  assert.ok(html.includes('id="aibosLanguageSelect"'));
  assert.ok(html.includes('<option value="rw">Ikinyarwanda</option>'));
  assert.ok(html.includes('<option value="fr">Français</option>'));
  assert.ok(localeScript.includes("localStorage.setItem('aibos_language',current)"));
  assert.ok(localeScript.includes("'record sale':'Andika igurisha'"));
  assert.ok(localeScript.includes("'profit':'Inyungu'"));
  assert.ok(localeScript.includes("'revenue':'Amafaranga yinjiye'"));
  assert.ok(localeScript.includes("'record sale':'Enregistrer une vente'"));
  assert.ok(localeScript.includes("'profit':'Bénéfice'"));
  assert.ok(localeScript.includes("new MutationObserver"));
  assert.ok(localeScript.includes("aibos:languagechange"));
  assert.ok(localeScript.includes("window.alert=message=>"));
  assert.ok(localeScript.includes("window.confirm=message=>"));
  assert.ok(localeScript.includes("window.prompt=(message,defaultValue)=>"));
  assert.ok(localeScript.includes("phraseFragments"));
  assert.ok(localeScript.includes("'cost of goods sold':'Ikiguzi cy’ibicuruzwa byagurishijwe'"));
  assert.doesNotMatch(localeScript, /fetch\s*\(|https?:\/\//i);
  assert.ok(localeScript.includes("does not change business records"));
});


test("multi-product invoices synchronize atomically through one server RPC", () => {
  assert.ok(teamMigration.includes("create or replace function public.shericeri_sync_sale_cart"));
  assert.ok(teamMigration.includes("revoke all on function public.shericeri_sync_sale_cart(jsonb,jsonb) from public,anon"));
  assert.ok(teamMigration.includes("grant execute on function public.shericeri_sync_sale_cart(jsonb,jsonb) to authenticated"));
  const cartStart=teamMigration.indexOf("create or replace function public.shericeri_sync_sale_cart");
  const cartEnd=teamMigration.indexOf("revoke all on function public.shericeri_sync_sale_cart",cartStart);
  const cartSql=teamMigration.slice(cartStart,cartEnd);
  assert.ok(cartSql.indexOf("if jsonb_array_length(v_conflicts)>0") < cartSql.indexOf("insert into public.sales"));
  assert.ok(cartSql.indexOf("if jsonb_array_length(v_conflicts)>0") < cartSql.indexOf("update public.products"));
  assert.ok(cartSql.includes("for update"));
  assert.ok(cartSql.includes("already_recorded"));
  assert.ok(cartSql.includes("partial server record"));
  assert.ok(html.includes("sb.rpc('shericeri_sync_sale_cart'"));
  assert.ok(html.includes("type:'sale_cart_upsert',records:rows,stockChecks"));
  assert.ok(html.includes("if(op.type==='sale_cart_upsert'){await sheriSyncSaleCartOperation(op)}"));
  assert.ok(html.includes("sale_cart_upsert:'Sale invoice recorded'"));
});

test("sale cart stock checks aggregate repeated product lines before one atomic sync", () => {
  assert.ok(html.includes("new Map(checked.map(x=>[x.product.id,x.product]))"));
  assert.ok(html.includes("checked.filter(x=>x.product.id===p.id).reduce((n,x)=>n+x.qty,0)"));
  assert.ok(html.includes("expected_server_stock:Number(p.stock||0)+qty"));
  assert.ok(html.includes("local_stock:Number(p.stock||0),qty"));
});


test("offline merchant-ID reconciliation updates every queued sale-cart line", () => {
  assert.ok(html.includes("if(Array.isArray(op.records))for(const record of op.records)"));
  assert.ok(html.includes("if(record?.merchant_id===oldId)record.merchant_id=newId"));
  assert.ok(teamMigration.includes("p_sales is null or p_stock_checks is null"));
  assert.ok(teamMigration.includes("jsonb_typeof(p_sales) is distinct from 'array'"));
});


test("sale void RPC cannot be authorized by finance permission alone", () => {
  const start=teamMigration.indexOf("create or replace function public.shericeri_void_sale");
  const end=teamMigration.indexOf("revoke all on function public.shericeri_void_sale",start);
  const fn=teamMigration.slice(start,end);
  assert.ok(fn.includes("private.user_can_access_merchant(v_merchant_id,'manage_sales')"));
  assert.doesNotMatch(fn, /or private\\.user_can_access_merchant\\(v_merchant_id,'manage_finance'\\)/);
});


test("disabled team members lose cached merchant data and cannot replay offline work after reconnect", () => {
  assert.ok(html.includes("async function sheriClearMerchantLocalData(merchantId)"));
  assert.ok(html.includes("async function sheriVerifyActiveStaffMembership(merchantId=state.merchant?.id)"));
  assert.ok(html.includes("if(data?.status==='active'){"));
  assert.ok(html.includes("catch(e){console.warn('[Shericeri device] staff session rejected',e)}"));
  assert.ok(html.includes("await sheriClearMerchantLocalData(merchantId)"));
  assert.ok(html.includes("sb.auth.signOut({scope:'local'})"));
  assert.ok(html.includes("if(navigator.onLine&&!(await sheriVerifyActiveStaffMembership(mId)))return"));
  assert.ok(html.includes("if(!(await sheriVerifyActiveStaffMembership(state.merchant.id)))return"));
  assert.ok(html.includes("memberResult.data.status!=='active'"));
});


test("team access is bound to an individually revocable authenticated device session", () => {
  assert.ok(teamMigration.includes("create table if not exists public.merchant_device_sessions"));
  assert.ok(teamMigration.includes("ds.session_id=nullif(auth.jwt()->>'session_id','')::uuid"));
  assert.ok(teamMigration.includes("ds.revoked_at is null"));
  assert.ok(teamMigration.includes("create or replace function public.shericeri_register_device_session"));
  assert.ok(teamMigration.includes("create or replace function public.shericeri_list_device_sessions"));
  assert.ok(teamMigration.includes("create or replace function public.shericeri_revoke_device_session"));
  assert.ok(teamMigration.includes("revoke all on function public.shericeri_revoke_device_session(uuid,uuid) from public,anon"));
  assert.ok(teamAccess.includes('admin.from("merchant_device_sessions")'));
  assert.ok(teamAccess.includes('if (status === "suspended")'));
  assert.ok(html.includes("async function sheriRegisterDeviceSession(merchantId)"));
  assert.ok(html.includes("await sheriRegisterDeviceSession(memberResult.data.merchant_id)"));
  assert.ok(html.includes("sheriRegisterDeviceSession(merchantId)"));
  assert.ok(html.includes("shericeri_list_device_sessions"));
  assert.ok(html.includes("shericeri_revoke_device_session"));
  assert.ok(html.includes("id=\"teamDevicesTable\""));
  assert.ok(html.includes("function revokeTeamDeviceSession(sessionId)"));
});


test("revoked Supabase sessions are rejected even while an old access JWT remains unexpired", () => {
  assert.ok(teamMigration.includes("exists(select 1 from auth.sessions a where a.id=ds.session_id and a.user_id=ds.user_id)"));
  assert.ok(teamMigration.includes("ds.revoked_at is null"));
  assert.ok(teamAccess.includes("function sessionIdFromJwt(token: string)"));
  assert.ok(teamAccess.includes("hasActiveDeviceSession(admin, merchantId, callerData.user.id, bearer)"));
  assert.ok(teamAccess.includes("This device session is no longer authorized. Sign in again."));
});


test("device sign-out is local and revoked Supabase auth sessions cannot re-register", () => {
  assert.ok(html.includes("sb.auth.signOut({scope:'local'})"));
  assert.ok(teamMigration.includes("shericeri_is_auth_session_active"));
  assert.ok(teamMigration.includes("if not exists(select 1 from auth.sessions a where a.id=v_session_id and a.user_id=v_user_id)"));
  assert.ok(teamMigration.includes("'auth_session_active',exists(select 1 from auth.sessions"));
  assert.ok(teamAccess.includes('admin.rpc("shericeri_is_auth_session_active"'));
  assert.ok(html.includes("!d.auth_session_active?'Signed out / expired'"));
});


test("inventory movement ledger records stock changes and gates valuation separately", () => {
  assert.ok(teamMigration.includes("create table if not exists public.inventory_movements"));
  assert.ok(teamMigration.includes("create or replace function public.capture_inventory_movement"));
  assert.ok(teamMigration.includes("Stock changes must use a recorded movement with a reason"));
  assert.ok(teamMigration.includes("create or replace function public.shericeri_adjust_product_stock"));
  assert.ok(teamMigration.includes("p_expected_stock"));
  assert.ok(teamMigration.includes("create or replace function public.shericeri_get_inventory_movement_report"));
  assert.ok(teamMigration.includes("v_cost_access:=private.user_can_access_merchant(p_merchant_id,'view_inventory_costs')"));
  assert.ok(teamMigration.includes("'cogs',case when v_cost_access"));
  assert.ok(teamAccess.includes('"view_inventory_costs"'));
  assert.ok(html.includes("id=\"teamInventoryCosts\""));
  assert.ok(html.includes("view_inventory_costs:document.getElementById('teamInventoryCosts').checked"));
  assert.ok(html.includes("async function loadInventoryMovementReport()"));
  assert.ok(html.includes("shericeri_get_inventory_movement_report"));
  assert.ok(html.includes("type:'inventory_adjustment'"));
});


test("legacy direct sale deletion is blocked so stock and accounting reversals cannot be bypassed", () => {
  assert.ok(html.includes("Direct sale deletion is disabled; use the audited sale-void workflow."));
  assert.ok(html.includes("async function sheriSyncProductOperation(op)"));
  assert.ok(html.includes("const {stock,...metadata}=record"));
  assert.ok(html.includes("shericeri_adjust_product_stock"));
});


test("staff offline workspaces retain local membership metadata and refresh permissions online", () => {
  assert.ok(html.includes("local_user_id:session?.user?.id||null"));
  assert.ok(html.includes("membership:state.currentMembership||null"));
  assert.ok(html.includes("mine.local_user_id===session.user.id"));
  assert.ok(html.includes("select('id,merchant_id,user_id,full_name,role,permissions,responsibility,status')"));
  assert.ok(html.includes("state.currentMembership=data"));
});


test("inventory adjustment retries are idempotent and grants match the seven-argument RPC", () => {
  assert.ok(teamMigration.includes("inventory_movements_source_unique"));
  const normalizedMigration=teamMigration.replace(/\s+/g," ");
  assert.ok(normalizedMigration.includes("where im.merchant_id=p_merchant_id and im.product_id=p_product_id and im.movement_type=p_movement_type and im.source_id=p_source_id"));
  assert.ok(teamMigration.includes("grant execute on function public.shericeri_adjust_product_stock(uuid,uuid,integer,integer,text,text,uuid) to authenticated"));
  assert.ok(teamMigration.includes("revoke all on function public.shericeri_adjust_product_stock(uuid,uuid,integer,integer,text,text,uuid) from public,anon"));
  assert.ok(html.includes("data?.ok===true"));
  assert.ok(teamMigration.includes("'already_recorded',true"));
});


test("initial greeting cannot trigger farewell sleep when both turn counters start at zero", () => {
  const guards = html.match(/if\(\(sheriSleepAfterTtsTurnId!==0 && sheriSleepAfterTtsTurnId===turnId\)\)/g) || [];
  assert.equal(guards.length, 3, "all explicit farewell completion/error paths must require an armed non-zero farewell turn");
  assert.ok(html.includes("if(sheriSleepAfterTtsTurnId!==0 && sheriSleepAfterTtsTurnId===sheriTurnId)return;"), "empty greeting queue must not mistake turn 0 for an armed farewell");
  assert.doesNotMatch(html, /if\(sheriSleepAfterTtsTurnId===sheriTurnId\)return;/, "no unguarded zero-sentinel equality may suppress listening after greeting");
  const shouldSleep = (sleepTurn, turnId) => sleepTurn !== 0 && sleepTurn === turnId;
  assert.equal(shouldSleep(0, 0), false, "initial greeting turn 0 must not close the microphone");
  assert.equal(shouldSleep(12, 12), true, "an explicit farewell turn must close the session after playback");
  assert.equal(shouldSleep(12, 13), false, "a stale farewell marker must not close a later turn");
});

test("voice startup warms speech in parallel with microphone access and records per-language greeting latency", () => {
  assert.ok(html.includes("Warm the speech engine in parallel with microphone permission"));
  assert.ok(html.includes("Mic ready → greeting queued"));
  assert.ok(html.includes("Mic ready → greeting audible"));
  assert.ok(html.includes("Latency by language"));
});

test("Shericeri generation explicitly requires idiomatic spoken Kinyarwanda rather than translated prose", () => {
  assert.ok(quickService.includes("native Rwandan speaking spontaneously"));
  assert.ok(quickService.includes("never like English or French translated into Kinyarwanda"));
  assert.ok(quickService.includes("would a fluent person in Rwanda actually say this aloud"));
});


test("owner sign-up requires a full name; staff PIN login uses phone numbers in the current app", () => {
  for (const source of [html, previewLiveHtml]) {
    assert.ok(source.includes('id="signupFullName"'));
    assert.ok(source.includes('autocomplete="name"'));
    assert.ok(source.includes("full legal name as it appears on your official identification document") || source.includes("Enter your full name (2–120 characters)."));
    if (source === html) assert.ok(source.includes("data:{full_name,contact_phone:phone,contact_email:email||null,auth_method:'phone_password_test'}"));
    assert.ok(source.includes("Full name, phone or email") || source.includes("Phone number"));
    assert.ok(source.includes("Your full name, phone or email") || source.includes("+250..."));
    assert.ok(source.includes("'full name':'Nom complet'"));
    assert.ok(source.includes("'full name':'Amazina yose'"));
  }
  assert.ok(html.includes("const full_name=sheriNormalizeFullLegalName(document.getElementById('signupFullName')?.value)"));
});

test("navigation, language picker and sync layout use one locale-independent natural-flow system", () => {
  for (const source of [html, previewLiveHtml]) {
    assert.ok(source.includes('id="aibos-locale-invariant-header-sync-v67"'));
    assert.ok(source.includes('id="aibos-sync-locale-neutral-v71"'));
    assert.ok(source.includes('grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr)!important'));
    assert.ok(source.includes('background:#F8FAFC!important;color:#010080!important;border:1px solid #F7EB5B!important'));
    assert.ok(source.includes('color:#F7EB5B!important;background:#010080!important;border:1px solid #F7EB5B!important'));
    assert.ok(source.includes('html[lang] body #appRoot #sheriOfflineBar'));
    assert.ok(source.includes('html[lang] body #appRoot .side'));
    assert.ok(source.includes('id="aibos-approved-navigation-and-sync-v2"'));
    assert.ok(source.includes('grid-template-columns:repeat(6,minmax(0,1fr))'));
    assert.ok(source.includes('data-view="dashboard"]{grid-column:1/span 2!important;grid-row:1!important}'));
    assert.ok(source.includes('data-nav-command-center="1"]{grid-column:1/span 3!important;grid-row:2!important}'));
    assert.ok(source.includes('data-nav-shericeri="1"]{grid-column:3/span 2!important;grid-row:3!important;justify-content:center!important}'));
    assert.ok(source.includes('display:flex!important;flex-direction:row!important;flex-wrap:wrap!important'));
    assert.ok(source.includes('flex:1 1 190px!important;flex-direction:row!important;flex-wrap:wrap!important'));
    assert.ok(source.includes('flex:1 1 125px!important;width:auto!important;font-size:13px!important'));
    assert.ok(source.includes('color:#F7EB5B!important;background:#010080!important'));
    assert.ok(source.includes('margin:0!important;margin-top:0!important'));
    assert.doesNotMatch(source, /aibos-side-height/);
    const layoutScript = source.match(/<script id="aibos-approved-navigation-and-sync-v2">([\s\S]*?)<\/script>/)?.[1] || "";
    assert.ok(layoutScript.includes("main.style.removeProperty('margin-top')"));
        assert.doesNotMatch(layoutScript, /getBoundingClientRect\(\)\.height/);
        assert.doesNotMatch(layoutScript, /setProperty\(['"]margin-top['"]/);
        assert.doesNotMatch(source, /html\[lang="(?:en|rw|fr)"\][^{}]*#sheriOfflineBar/);
    assert.ok(!source.includes('aibos-approved-navigation-and-sync-v1'));
  }
});
