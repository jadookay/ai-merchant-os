import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html=fs.readFileSync(new URL('../preview-live/index.html',import.meta.url),'utf8');

test('APK8 recovery serializes duplicate Supabase sign-in bootstrap',()=>{
  assert.match(html,/let sheriAuthBootstrapPromise=null/);
  assert.match(html,/if\(sheriAuthBootstrapPromise&&sheriAuthBootstrapUserId===userId\)return sheriAuthBootstrapPromise/);
  assert.match(html,/sheriAuthBootstrapDoneUserId=sess\.user\.id/);
});

test('initial authenticated hydration reuses verified authorization without weakening later checks',()=>{
  assert.match(html,/loadAll\(true,true,localLoaded\)\.then\(async refreshed=>\{\s*sheriPerfMark\('remote-refresh-complete'\)/);
  assert.match(html,/async function loadAll\(silent=false,authorizationAlreadyVerified=false,localSnapshotAlreadyLoaded=false\)/);
  assert.match(html,/if\(!authorizationAlreadyVerified&&navigator\.onLine&&\!\(await sheriVerifyActiveStaffMembership\(mId\)\)\)return false/);
  assert.match(html,/sheriSyncOutbox\(true\)/);
});

test('navigation does not rebuild the hydrated workspace and accounting setup is outside render',()=>{
  assert.match(html,/if\(!sheriWorkspaceRendered\)\{if\(!sheriDeferBackgroundRender\(\)\)render\(\);\}/);
  assert.match(html,/let sheriAccountingBaseReady=false/);
  assert.match(html,/if\(sheriAccountingBaseReady\)\{renderMoney\(\);renderReports\(\);\}/);
  assert.doesNotMatch(html,/accEnsureBase\(\)\.then\(\(\)=>\{renderMoney\(\);renderReports\(\)\}\)/);
});

test('online sign-in verifies device authorization before hydrating or rendering cached business data',()=>{
  const start=html.indexOf('async function sheriRunAuthBootstrap(sess){');
  const end=html.indexOf('function sheriIsActuallyOffline()',start);
  assert.ok(start>=0&&end>start);
  const auth=html.slice(start,end);
  const authCheck=auth.indexOf('const authorized=await sheriVerifyActiveStaffMembership');
  // The earlier snapshot load belongs only to the trusted offline-restore
  // branch. Assert the online branch's hydration occurs after its fresh check.
  const snapshotStart=auth.indexOf('const localLoaded=await sheriLoadLocalSnapshot(state.merchant.id)',authCheck);
  const render=auth.indexOf('render();',snapshotStart);
  assert.ok(authCheck>=0&&snapshotStart>authCheck,'cached business data must not be hydrated before mandatory online authorization');
  assert.ok(render>snapshotStart,'workspace must not render before local snapshot restoration completes');
  assert.match(auth,/sheriPerfMark\\('membership-check-started'\\)/);
  assert.match(auth,/sheriPerfMark\\('local-snapshot-started'\\)/);
  assert.match(auth,/sheriPerfMark\\('local-snapshot-ready'\\)/);
});

test('locale DOM observer batches translated nodes and skips work for English',()=>{
  assert.match(html,/const pendingTranslationNodes=new Set\(\)/);
  assert.match(html,/if\(current==='en'\)return/);
  assert.match(html,/requestAnimationFrame\(flushPendingTranslations\)/);
});

test('Android captures the sign-in hydration phases as non-sensitive performance events',()=>{
  for(const phase of [
    'auth-session-received',
    'offline-init-started',
    'offline-init-complete',
    'merchant-lookup-started',
    'merchant-lookup-complete',
    'membership-check-started',
    'membership-check-complete',
    'local-snapshot-started',
    'local-snapshot-ready',
    'workspace-first-paint',
    'remote-refresh-complete'
  ])assert.ok(html.includes("sheriPerfMark('"+phase+"')"),'missing sign-in timing phase: '+phase);
  assert.match(html,/AIBOSX_PERF '\+JSON\.stringify\(event\)/);
  assert.match(native,/text\.startsWith\("AIBOSX_PERF "\)/);
  assert.match(native,/Log\.i\(TAG, text\)/);
});

test('APK8 preview remains isolated from production Supabase',()=>{
  assert.match(html,/https:\/\/hicvgrkltwkqhnioakcg\.supabase\.co/);
  assert.doesNotMatch(html,/bhtodxjhgucgwarpaqzy/);
});


const native=fs.readFileSync(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java',import.meta.url),'utf8');

test('Android startup records each cold-start stage without delaying the first visible sign-in surface',()=>{
  for(const marker of [
    'ACTIVITY_CREATE_STARTED=true',
    'WEBVIEW_CREATE_DURATION_MS=',
    'ACTIVITY_TO_LOAD_REQUEST_MS=',
    'LOAD_REQUEST_TO_PAGE_START_MS=',
    'WEBVIEW_FIRST_PAINT_MS=',
    'ACTIVITY_TO_FIRST_PAINT_MS=',
    'WEBVIEW_CREATE_TO_FIRST_PAINT_MS=',
    'LOAD_TO_ENTRY_VISIBLE_MS=',
    'ACTIVITY_TO_ENTRY_VISIBLE_MS='
  ])assert.ok(native.includes(marker),'missing startup timing marker: '+marker);
  assert.match(native,/verifyEntrySurface\(view, "DOM_ENTRY_SURFACE_VISIBLE_EARLY", 0, 5, false\)/);
  assert.match(native,/handler\.postDelayed\(startupTimeout, 18000\)/);
});
