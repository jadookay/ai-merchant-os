import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../preview-live/index.html', import.meta.url), 'utf8');
const logo = readFileSync(new URL('../preview-live/assets/aibosx-horizontal-dark.svg', import.meta.url), 'utf8');

test('V15 sidebar displays the complete AIBOSX horizontal logo and Boss Your Business slogan', () => {
  assert.match(app, /class="brand aibosx-sidebar-brand"/);
  assert.match(app, /src="assets\/aibosx-horizontal-dark\.svg"/);
  assert.match(app, /<span class="aibosx-brand-slogan">Boss Your Business<\/span>/);
  assert.match(app, /aibosx-boss-your-business-header-v1/);
  assert.match(logo, /AIBOSX horizontal logo for dark backgrounds/);
  assert.match(logo, /SMARTER BUSINESS\. GREATER IMPACT\./);
});
