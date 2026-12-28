import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const html = await readFile(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const edge = await readFile(new URL('../supabase/functions/team-access/index.ts', import.meta.url), 'utf8');

test('phone normalization accepts Rwanda local and international formats', () => {
  const match = html.match(/function sheriNormalizeAuthPhone\(value\)\s*\{[\s\S]*?\n\}/);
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

test('owner registration accepts either email-first or phone-first login without SMS dependency', () => {
  assert.match(html, /id="signupPhone"[^>]*autocomplete="tel"/);
  assert.match(html, /function sheriPhoneLoginEmail\(phone\)/);
  assert.match(html, /phone-login\.shericeri\.test/);
  assert.match(html, /sb\.auth\.signUp\(\{email:loginEmail,password,options\}\)/);
  assert.ok(html.includes("if(data.session){setAuthStatus('Account created. Let’s set up your business…');await onAuthed(data.session);}"), 'registration must continue immediately when Supabase returns a session');
  assert.ok(html.includes('Phone-first accounts use the registered phone number to sign in. Email-first accounts use the registered email address.'), 'signup screen must explain both login methods');
  assert.match(html, /contact_phone:phone\|\|null,contact_email:email\|\|null,auth_method:email\?'email_password':'phone_password_test'/);
  assert.match(html, /const loginEmail=email\|\|sheriPhoneLoginEmail\(phone\)/);
  assert.match(html, /Legacy phone sign-in request timed out/);
  assert.match(html, /Enter either an email address or a phone number to use as your login/);\n  assert.match(html, /const loginEmail=email\\|\\|sheriPhoneLoginEmail\\(phone\\)/);
});

test('owner and staff PIN sign-in accept phone or email identifiers', () => {
  assert.match(html, /sb\.auth\.signInWithPassword\(credentials\)/);
  assert.match(html, /function signInWithTeamPin\(\)[\s\S]*?rawIdentifier[\s\S]*?identifier,pin/);
  assert.match(html, /Email address or phone number/);
  assert.match(html, /id="staffIdentifier" type="text" inputmode="text" autocomplete="username"/);
  assert.match(html, /id="teamPhone" type="tel" required/);
  assert.match(edge, /p_identifier:\s*identifier/);
  assert.match(edge, /if \(!phone\) return json\(\{ error: "A staff phone number is required/);
  assert.match(edge, /if \(!nextPhone\) return json\(\{ error: "A staff phone number is required/);
});

test('account authentication edits do not replace transaction, ledger or sync paths', () => {
  for (const name of ['recordSale','sheriQueue','sheriSyncOutbox','sheriSyncSaleOperation','sheriSyncSaleCartOperation','sheriWrapSyncBatch']) {
    assert.ok(html.includes('function ' + name) || html.includes('async function ' + name), 'Missing protected function ' + name);
  }
  assert.match(html, /function sheriWrapSyncBatch\(name\)\{/);
});

test('generated staff Auth passwords stay within Supabase 72-character limit', () => {
  const match = edge.match(/function randomPassword\(\)\s*\{[\s\S]*?\n\}/);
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
  assert.match(ownerBranch,/if\(!navigator\.onLine\)\{sheriPerfMark\('security-verification-offline-cache'\);return true\}/);
  assert.ok(ownerBranch.includes("await sheriRegisterDeviceSession(merchantId);sheriPerfMark('security-verification-success');return true"));
  assert.ok(ownerBranch.includes('await sheriClearMerchantLocalData(merchantId)'));
  assert.ok(ownerBranch.includes('if(/already registered to another device|device session has been revoked|did not authorize this device session/i.test(String(e?.message||e)))'));
  assert.ok(ownerBranch.includes('return false'));
  assert.ok(helper.includes('A missing or suspended membership is an explicit authorization denial.'));
  assert.ok(helper.includes('if(/already registered to another device|device session has been revoked|did not authorize this device session/i.test(String(e?.message||e)))'));
  const authStart = html.indexOf('async function sheriRunAuthBootstrap(sess)');
  const authEnd = html.indexOf('\n}\nfunction showSignIn()', authStart);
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
  const authEnd = html.indexOf('\n}\nfunction showSignIn()', authStart);
  const onAuthed = html.slice(authStart, authEnd);
  assert.ok(onAuthed.includes('if(complete&&navigator.onLine)'));
  assert.ok(onAuthed.includes('if(complete&&merchantProfileComplete(state.merchant))'));
  assert.match(html,/if\(!navigator\.onLine\)\{sheriPerfMark\('security-verification-offline-cache'\);return true\}/);
});

test('unlinked optional contact email is not falsely presented as an active login identifier', () => {
  assert.match(html, /contact_email:email\|\|null/);
  assert.match(html, /Email sign-in was not accepted\. If this is the optional contact email on a phone-first account, use the registered phone number instead/);
  assert.match(html, /const credentials=isPhone\?\{email:sheriPhoneLoginEmail\(phone\),password\}:\{email,password\}/);
  assert.match(html, /Legacy phone sign-in request timed out/);
});

test('legacy phone-only staff PIN failure gives a safe existing-account fallback', () => {
  assert.match(edge, /This legacy phone-only account cannot use PIN-only staff sign-in yet/);
  assert.match(edge, /registered phone number and password/);
  assert.match(html, /function signInWithTeamPin\(\)[\s\S]*?if\(error\|\|!data\?\.token_hash\)throw error/);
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
  assert.ok(edge.includes('Use the owner account to change another administrator\'s access'));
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
  assert.match(html,/if\(!navigator\.onLine\)\{sheriPerfMark\('security-verification-offline-cache'\);return true\}/, 'offline owner workspace access must remain available');
});


test('owner team-management Edge Function actions also require a registered active device session', () => {
  const guarded = edge.match(/if \(!\(await hasActiveDeviceSession\(admin, merchantId, callerData\.user\.id, bearer\)\)\) \{/g) || [];
  assert.equal(guarded.length, 2, 'both add-member and update-member paths must check the owner device session');
  assert.equal((edge.match(/if \(!isOwner && !\(await hasActiveDeviceSession/g) || []).length, 0, 'owner must not bypass device-session validation');
  assert.ok(edge.includes('const { data: authSessionActive, error: authSessionError } = await admin.rpc'));
  assert.ok(edge.includes('return authSessionActive === true'));
});


const androidMain = await readFile(new URL('../android/app/src/main/java/rw/jadookay/aibos/MainActivity.java', import.meta.url), 'utf8');
const androidManifest = await readFile(new URL('../android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8');
const androidGradle = await readFile(new URL('../android/app/build.gradle', import.meta.url), 'utf8');

test('Android cold launch and foreground resume load the bundled APK8 app shell instead of restoring a blank WebView snapshot', () => {
  assert.match(androidMain, /onCreate\(Bundle state\)[\s\S]*?loadAppUrl\(\)/);
  assert.ok(androidMain.includes('verifyEntrySurface(view, "DOM_ENTRY_SURFACE_VISIBLE", 0, 16, true)'));
  assert.match(androidMain, /WebViewAssetLoader/);
  assert.ok(androidMain.includes('appassets.androidplatform.net/assets/preview-live/android-entry.html'));
  assert.match(androidMain, /private void loadAppUrl\(\)[\s\S]*?webView\.loadUrl\(LOCAL_APP_URL\)/);
  assert.match(androidMain, /protected void onResume\(\)[\s\S]*?\(!startupVerified && !startupContentCommitted && !loadInProgress\) \|\| pageLoadFailed[\s\S]*?loadAppUrl\(\)/);
  assert.match(androidMain, /onRenderProcessGone/);
  assert.ok(!androidMain.includes('webView.restoreState(state)'), 'cold launch must not restore a potentially blank renderer snapshot');
  assert.match(androidMain, /setDomStorageEnabled\(true\)/);
  assert.match(androidMain, /setDatabaseEnabled\(true\)/);
});

test('Android launcher uses the official AIBOSX logo artwork', () => {
  assert.match(androidManifest, /android:icon="@drawable\/aibosx_logo"/);
  assert.match(androidManifest, /android:roundIcon="@drawable\/aibosx_logo"/);
});

test('preview authentication clearly separates isolated test users from production trial accounts', () => {
  assert.match(html, /const SUPABASE_URL = 'https:\/\/hicvgrkltwkqhnioakcg\.supabase\.co'/);
  assert.doesNotMatch(html, /const SUPABASE_URL = 'https:\/\/bhtodxjhgucgwarpaqzy\.supabase\.co'/);
});

test('updated preview APK has a higher installable version code', () => {
  assert.match(androidGradle, /versionCode 16/);
  assert.match(androidGradle, /versionName 'AIBOSX-offline-completion-migration.16'/);
});


test('Android build bundles the approved preview web app into app assets', () => {
  assert.match(androidGradle, /copyPreviewWebAssets/);
  assert.match(androidGradle, /androidx\.webkit:webkit/);
});
