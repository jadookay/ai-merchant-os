import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app=readFileSync(new URL('../preview-live/index.html',import.meta.url),'utf8');
const presets=readFileSync(new URL('../preview-live/staff-responsibility-presets.js',import.meta.url),'utf8');
const teamAccess=readFileSync(new URL('../supabase/functions/team-access/index.ts',import.meta.url),'utf8');
const start=app.indexOf('function sheriCan(permission)');
const end=app.indexOf('function sheriAiAccessScope()',start);
assert.ok(start>=0&&end>start,'Staff permission guard must exist');
const permissionSource=app.slice(start,end);

function access(state,session){
  return new Function('state','session',permissionSource+';return {sheriCan,sheriPermissionButton};')(state,session);
}

test('owner and admin have full app permission while unauthenticated users have none',()=>{
  assert.equal(access({merchant:{user_id:'owner'}},null).sheriCan('manage_finance'),false);
  assert.equal(access({merchant:{user_id:'owner'}},{user:{id:'owner'}}).sheriCan('manage_finance'),true);
  assert.equal(access({merchant:{user_id:'merchant-owner'},currentMembership:{role:'admin',permissions:{}}},{user:{id:'staff'}}).sheriCan('manage_finance'),true);
});

test('manager and staff permissions remain explicit and cannot be widened by responsibility presets',()=>{
  const manager=access({merchant:{user_id:'owner'},currentMembership:{role:'manager',permissions:{manage_sales:true,manage_team:true,view_inventory:true}}},{user:{id:'manager'}});
  assert.equal(manager.sheriCan('manage_sales'),true);
  assert.equal(manager.sheriCan('manage_team'),true);
  assert.equal(manager.sheriCan('manage_finance'),false);
  const staff=access({merchant:{user_id:'owner'},currentMembership:{role:'staff',permissions:{view_inventory:true,view_sales:true}}},{user:{id:'staff'}});
  assert.equal(staff.sheriCan('view_inventory'),true);
  assert.equal(staff.sheriCan('manage_finance'),false);
  assert.equal(staff.sheriCan('manage_team'),false);
  assert.match(presets,/Duties describe the job; access permissions above still control what the employee can do/);
  assert.doesNotMatch(presets,/permissions\s*=|currentMembership|sheriCan\s*\(/);
});

test('permission-gated UI elements are omitted when the active membership lacks access',()=>{
  const {sheriPermissionButton}=access({merchant:{user_id:'owner'},currentMembership:{role:'staff',permissions:{view_inventory:true}}},{user:{id:'staff'}});
  assert.equal(sheriPermissionButton('manage_finance','<button>Approve</button>'),'');
  assert.equal(sheriPermissionButton('view_inventory','<button>Stock</button>'),'<button>Stock</button>');
});

test('server-side team access requires an active device session and prevents manager privilege escalation',()=>{
  assert.match(teamAccess,/hasActiveDeviceSession\(admin,\s*merchantId,\s*callerData\.user\.id,\s*bearer\)/);
  assert.match(teamAccess,/membership\.role === "admin" \|\| \(membership\.role === "manager" && callerPermissions\.manage_team === true\)/);
  assert.match(teamAccess,/callerPermissions\[permission\] !== true/);
  assert.match(teamAccess,/Only the owner or an existing administrator may create an administrator/);
  assert.match(teamAccess,/Only the business owner or an administrator can create another administrator/);
  assert.match(teamAccess,/Manager-level controls can only be assigned to a manager or administrator role/);
});
