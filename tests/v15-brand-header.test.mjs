import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const slogan = readFileSync(new URL('../preview-live/assets/boss-your-business.svg', import.meta.url), 'utf8');
const worker = readFileSync(new URL('../preview-live/shericeri_v14_4_aibos_sync_sw.js', import.meta.url), 'utf8');

test('V15 sidebar displays the complete AIBOSX logo and Boss Your Business slogan', () => {
  assert.ok(app.includes('class="brand aibosx-sidebar-brand"'));
  assert.ok(app.includes('src="assets/aibosx-logo.webp"'));
  assert.ok(app.includes('src="assets/boss-your-business.svg"'));
  assert.ok(app.includes('aibosx-boss-your-business-header-v1'));\n  assert.ok(app.includes('<div class="brand"><img class="aibosx-brand-logo" src="assets/aibosx-logo.webp" alt="AIBOSX full logo"><img class="aibosx-brand-slogan" src="assets/boss-your-business.svg" alt="Boss Your Business"></div>'), 'sign-in header must include the white slogan beside the full logo');\n  assert.ok(app.includes('#authScreen .auth-card>.brand .aibosx-brand-slogan'));
  assert.ok(slogan.includes('Boss Your Business'));
  assert.match(slogan, /fill="#FFFFFF"/);
  assert.ok(worker.includes("const BRAND_SLOGAN='./assets/boss-your-business.svg'"));
  assert.ok(worker.includes('cache.put(BRAND_SLOGAN_URL,slogan.clone())'));
});
