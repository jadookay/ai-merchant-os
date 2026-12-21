import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const html = await readFile(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const edge = await readFile(new URL('../supabase/functions/team-access/index.ts', import.meta.url), 'utf8');

test('phone normalization accepts Rwanda local and international formats', () => {
  const match = html.match(/function sheriNormalizeAuthPhone\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(value\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFaileds*\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed{[\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFaileds\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailedS]*?\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailedn\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed}/);
  assert.ok(match, 'phone normalization helper must exist');
  const context = {};
  vm.runInNewContext(match[0] + '; this.normalize = sheriNormalizeAuthPhone;', context);
  const normalize = context.normalize;
  assert.equal(normalize('0788 123 456'), '+250788123456');
  assert.equal(normalize('788123456'), '+250788123456');
  assert.equal(normalize('+250 788 123 456'), '+250788123456');
  assert.equal(normalize('00250788123456'), '+250788123456');
  assert.equal(normalize('not a phone'), null);
  assert.equal(normalize('1234'), null);
});

test('owner registration and login use a phone-derived email alias without Twilio or SMS', () => {
  assert.match(html, /id="signupPhone"[^>]*required/);
  assert.match(html, /function sheriPhoneLoginEmail\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(phone\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)/);
  assert.match(html, /phone-login\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.shericeri\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.test/);
  assert.match(html, /sb\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.auth\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.signUp\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed{email:loginEmail,password,options\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed}\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)/);
  assert.ok(html.includes("if(data.session){setAuthStatus('Account created. Let’s set up your business…');await onAuthed(data.session);}"), 'registration must continue immediately when Supabase returns a session');
  assert.ok(html.includes('No Supabase Phone provider, Twilio SID, Auth Token, or SMS is used.'), 'signup screen must explain no-SMS testing mode');
  assert.match(html, /contact_phone:phone,contact_email:email\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed|\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed|null,auth_method:'phone_password_test'/);
  assert.match(html, /email:sheriPhoneLoginEmail\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(phone\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed),password/);
  assert.match(html, /Legacy phone sign-in request timed out/);
  assert.match(html, /Confirm email under Supabase Auth/);
});

test('owner and staff PIN sign-in accept phone or email identifiers', () => {
  assert.match(html, /sb\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.auth\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.signInWithPassword\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(credentials\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)/);
  assert.match(html, /function signInWithTeamPin\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)[\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFaileds\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailedS]*?rawIdentifier[\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFaileds\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailedS]*?identifier,pin/);
  assert.match(html, /Phone number or email/);
  assert.match(html, /id="staffIdentifier" type="text" inputmode="text" autocomplete="username"/);
  assert.match(html, /id="teamPhone" type="tel" required/);
  assert.match(edge, /p_identifier:\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFaileds*identifier/);
  assert.match(edge, /if \(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(!phone\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed) return json\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed{ error: "A staff phone number is required/);
  assert.match(edge, /if \(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(!nextPhone\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed) return json\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed{ error: "A staff phone number is required/);
});

test('account authentication edits do not replace transaction, ledger or sync paths', () => {
  for (const name of ['recordSale','sheriQueue','sheriSyncOutbox','sheriSyncSaleOperation','sheriSyncSaleCartOperation','sheriWrapSyncBatch']) {
    assert.ok(html.includes('function ' + name) || html.includes('async function ' + name), 'Missing protected function ' + name);
  }
  assert.match(html, /function sheriWrapSyncBatch\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(name\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed{/);
});

test('generated staff Auth passwords stay within Supabase 72-character limit', () => {
  const match = edge.match(/function randomPassword\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFaileds*\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed{[\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFaileds\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailedS]*?\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailedn\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed}/);
  assert.ok(match, 'staff password generator must exist');
  const context = { crypto: { getRandomValues(bytes) { for (let i = 0; i < bytes.length; i++) bytes[i] = i; return bytes; } } };
  vm.runInNewContext(match[0] + '; this.makePassword = randomPassword;', context);
  const password = context.makePassword();
  assert.equal(password.length, 64);
  assert.ok(password.length <= 72);
  assert.match(password, /^[0-9a-f]{64}$/);
});

test('online cached-workspace access is gated by current membership and device authorization', () => {
  const helperStart = html.indexOf('async function sheriVerifyActiveStaffMembership');
  const helperEnd = html.indexOf('async function sheriSaveSnapshot', helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart, 'server authorization helper must exist');
  const helper = html.slice(helperStart, helperEnd);
  const ownerStart = helper.indexOf('if(state.merchant?.user_id===session.user.id)');
  const ownerEnd = helper.indexOf('const {data,error}=sb.from', ownerStart);
  const ownerBranch = helper.slice(ownerStart, ownerEnd);
  assert.match(ownerBranch,/if\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(!navigator\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.onLine\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed{sheriPerfMark\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed('security-verification-offline-cache'\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed);return true\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed}/);
  assert.ok(ownerBranch.includes("await sheriRegisterDeviceSession(merchantId);sheriPerfMark('security-verification-success');return true"));
  assert.ok(ownerBranch.includes('await sheriClearMerchantLocalData(merchantId)'));
  assert.ok(ownerBranch.includes('if(/already registered to another device|device session has been revoked|did not authorize this device session/i.test(String(e?.message||e)))'));
  assert.ok(ownerBranch.includes('return false'));
  assert.ok(helper.includes('A missing or suspended membership is an explicit authorization denial.'));
  assert.ok(helper.includes('if(/already registered to another device|device session has been revoked|did not authorize this device session/i.test(String(e?.message||e)))'));
  const authStart = html.indexOf('async function sheriRunAuthBootstrap(sess)');
  const authEnd = html.indexOf('\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailedn}\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailednfunction showSignIn()', authStart);
  const onAuthed = html.slice(authStart, authEnd);
  const gate = onAuthed.indexOf('if(complete&&navigator.onLine)');
  const expose = onAuthed.indexOf("document.getElementById('appRoot').style.display=''", gate);
  assert.ok(gate >= 0 && expose > gate, 'online authorization must complete before the workspace is displayed');
  assert.ok(onAuthed.includes("if(navigator.onLine){") && onAuthed.includes("session=null;showSignIn();"), 'online profile lookup errors must fail closed instead of showing cached business data');
  assert.ok(onAuthed.slice(gate, expose).includes('await sheriVerifyActiveStaffMembership'));
  assert.ok(onAuthed.slice(gate, expose).includes('showSignIn()'));
});

test('offline-first cached workspace is not blocked by an unavailable network authorization check', () => {
  const authStart = html.indexOf('async function sheriRunAuthBootstrap(sess)');
  const authEnd = html.indexOf('\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailedn}\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailednfunction showSignIn()', authStart);
  const onAuthed = html.slice(authStart, authEnd);
  assert.ok(onAuthed.includes('if(complete&&navigator.onLine)'));
  assert.ok(onAuthed.includes('if(complete&&merchantProfileComplete(state.merchant))'));
  assert.match(html,/if\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(!navigator\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.onLine\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed{sheriPerfMark\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed('security-verification-offline-cache'\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed);return true\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed}/);
});

test('unlinked optional contact email is not falsely presented as an active login identifier', () => {
  assert.match(html, /contact_email:email\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed|\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed|null/);
  assert.match(html, /Email sign-in was not accepted\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed. If this is the optional contact email on a phone-first account, use the registered phone number instead/);
  assert.match(html, /const credentials=isPhone\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed?\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed{email:sheriPhoneLoginEmail\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(phone\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed),password\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed}:\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed{email,password\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed}/);
  assert.match(html, /Legacy phone sign-in request timed out/);
});

test('legacy phone-only staff PIN failure gives a safe existing-account fallback', () => {
  assert.match(edge, /This legacy phone-only account cannot use PIN-only staff sign-in yet/);
  assert.match(edge, /registered phone number and password/);
  assert.match(html, /function signInWithTeamPin\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)[\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFaileds\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailedS]*?if\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(error\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed|\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed|!data\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed?\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.token_hash\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)throw error/);
});


const teamSql = await readFile(new URL('../supabase/migrations/20261112183000_aibos_merchant_team_access.sql', import.meta.url), 'utf8');

test('team-management roles cannot grant permissions they do not hold', () => {
  assert.ok(edge.includes('membership.role === "admin" || (membership.role === "manager" && callerPermissions.manage_team === true)'));
  assert.ok(edge.includes('const isPrivilegedGrantor = callerRole === "owner" || callerRole === "admin"'));
  assert.ok(edge.includes('callerPermissions[permission] !== true'));
  assert.ok(edge.includes('if (role === "admin" && !isPrivilegedGrantor)'));
  assert.ok(edge.includes('Only the business owner or an administrator can create another administrator.'));
});

test('editing an administrator is restricted to the owner or an administrator', () => {
  assert.ok(edge.includes('if (target.role === "admin" && !privileged)'));
  assert.ok(edge.includes('if (role === "admin" && !privileged)'));
  assert.ok(edge.includes('Use the owner account to change another administrator\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed's access'));
});

test('suspending or changing a team member revokes all active device sessions first', () => {
  const revokeStart = edge.indexOf('// Revoke every registered device before suspending the membership.');
  const patchStart = edge.indexOf('const memberPatch', revokeStart);
  assert.ok(revokeStart >= 0 && patchStart > revokeStart);
  const revokeBlock = edge.slice(revokeStart, patchStart);
  assert.ok(revokeBlock.includes('.is("revoked_at", null)'));
  assert.ok(revokeBlock.includes('if (revokeError) throw revokeError'));
  assert.ok(revokeBlock.includes('revoked_by: callerData.user.id'));
});

test('device authorization requires an active Auth session and non-revoked device record', () => {
  assert.ok(edge.includes('async function hasActiveDeviceSession'));
  assert.ok(edge.includes('if (!sessionId) return false'));
  assert.ok(edge.includes('shericeri_is_auth_session_active'));
  assert.ok(teamSql.includes('auth.sessions a'));
  assert.ok(teamSql.includes('a.id=v_session_id and a.user_id=v_user_id'));
  assert.ok(teamSql.includes('ds.revoked_at is null'));
  assert.ok(teamSql.includes("mm.status='active'"));
});


const ownerAuthzMigration = await readFile(new URL('../supabase/migrations/20261213142741_require_owner_device_session_for_rpc_access.sql', import.meta.url), 'utf8');

test('owner RPC access requires the registered, active device session on the server', () => {
  assert.ok(ownerAuthzMigration.includes('m.user_id=(select auth.uid())'));
  assert.ok(ownerAuthzMigration.includes('public.merchant_device_sessions ds'));
  assert.ok(ownerAuthzMigration.includes("ds.session_id=nullif(auth.jwt()->>'session_id','')::uuid"));
  assert.ok(ownerAuthzMigration.includes('ds.revoked_at is null'));
  assert.ok(ownerAuthzMigration.includes('a.id=ds.session_id'));
  assert.ok(ownerAuthzMigration.includes('a.user_id=ds.user_id'));
  assert.ok(ownerAuthzMigration.includes('REVOKE ALL ON FUNCTION private.user_can_access_merchant'));
  assert.ok(ownerAuthzMigration.includes('TO authenticated'));
  assert.match(html,/if\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(!navigator\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.onLine\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed{sheriPerfMark\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed('security-verification-offline-cache'\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed);return true\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed}/, 'offline owner workspace access must remain available');
});


test('owner team-management Edge Function actions also require a registered active device session', () => {
  const guarded = edge.match(/if \(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(!\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(await hasActiveDeviceSession\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(admin, merchantId, callerData\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.user\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.id, bearer\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed) \(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed{/g) || [];
  assert.equal(guarded.length, 2, 'both add-member and update-member paths must check the owner device session');
  assert.equal((edge.match(/if \(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(!isOwner && !\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(await hasActiveDeviceSession/g) || []).length, 0, 'owner must not bypass device-session validation');
  assert.ok(edge.includes('const { data: authSessionActive, error: authSessionError } = await admin.rpc'));
  assert.ok(edge.includes('return authSessionActive === true'));
});


const androidMain = await readFile(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java', import.meta.url), 'utf8');
const androidManifest = await readFile(new URL('../android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8');
const androidGradle = await readFile(new URL('../android/app/build.gradle', import.meta.url), 'utf8');

test('Android cold launch and foreground resume load the bundled APK8 app shell instead of restoring a blank WebView snapshot', () => {
  assert.match(androidMain, /onCreate\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(Bundle state\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)[\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFaileds\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailedS]*?loadAppUrl\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)/);
  assert.ok(androidMain.includes('verifyEntrySurface(view, "DOM_ENTRY_SURFACE_VISIBLE", 0, 7, true)'));
  assert.ok(androidMain.includes('NATIVE_FIRST_PAINT_REVEALED=true'));
  assert.match(androidMain, /WebViewAssetLoader/);
  assert.match(androidMain, /appassets\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.androidplatform\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.net\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed/assets\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed/preview-live\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed/index\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.html/);
  assert.match(androidMain, /private void loadAppUrl\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)[\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFaileds\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailedS]*?webView\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.loadUrl\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(LOCAL_APP_URL\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)/);
  assert.match(androidMain, /protected void onResume\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)[\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFaileds\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailedS]*?\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(!startupVerified && !startupContentCommitted && !loadInProgress\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed) \(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed|\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed|\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed[\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFaileds\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailedS]*?loadAppUrl\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)/);
  assert.match(androidMain, /onRenderProcessGone/);
  assert.ok(!androidMain.includes('webView.restoreState(state)'), 'cold launch must not restore a potentially blank renderer snapshot');
  assert.match(androidMain, /setDomStorageEnabled\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(true\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)/);
  assert.match(androidMain, /setDatabaseEnabled\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed(true\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed)/);
});

test('Android launcher uses the official AIBOSX logo artwork', () => {
  assert.match(androidManifest, /android:icon="@drawable\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed/aibosx_logo"/);
  assert.match(androidManifest, /android:roundIcon="@drawable\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed/aibosx_logo"/);
});

test('preview authentication clearly separates isolated test users from production trial accounts', () => {
  assert.match(html, /const SUPABASE_URL = 'https:\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed/\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed/hicvgrkltwkqhnioakcg\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.supabase\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.co'/);
  assert.doesNotMatch(html, /const SUPABASE_URL = 'https:\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed/\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed/bhtodxjhgucgwarpaqzy\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.supabase\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.co'/);
});

test('updated preview APK has a higher installable version code', () => {
  assert.match(androidGradle, /versionCode 15/);
  assert.match(androidGradle, /versionName 'APK8-first-paint-test.15'/);
});


test('Android build bundles the approved preview web app into app assets', () => {
  assert.match(androidGradle, /copyPreviewWebAssets/);
  assert.match(androidGradle, /androidx\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed.webkit:webkit/);
});
