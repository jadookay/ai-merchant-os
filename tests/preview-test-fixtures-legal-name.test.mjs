import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const fixture = await readFile(new URL('../supabase/functions/preview-test-fixtures/index.ts', import.meta.url), 'utf8');
const migration = await readFile(new URL('../supabase/migrations/20261123120000_require_full_legal_name_for_auth_users.sql', import.meta.url), 'utf8');

test('preview fixture Auth identities satisfy the server-side legal-name trigger', () => {
  assert.match(migration, /candidate_name := coalesce\([\s\S]*?new\.raw_user_meta_data ->> 'full_name'/);
  assert.match(migration, /public\.is_valid_full_legal_name\(candidate_name\)/);
  assert.match(fixture, /user_metadata: \{ full_name: "AIBOSX Preview Owner", \[TEST_MARKER\]: true, fixture_type: "owner"/);
  assert.match(fixture, /user_metadata: \{ full_name: "AIBOSX Preview Staff", \[TEST_MARKER\]: true, fixture_type: "staff"/);
});

test('fixture legal-name metadata remains explicitly synthetic and cleanup-identifiable', () => {
  assert.match(fixture, /const TEST_DOMAIN = "aibosx-test\.invalid"/);
  assert.match(fixture, /const TEST_MARKER = "aibosx_preview_fixture_v1"/);
  assert.match(fixture, /fixtureOwner\.user\.user_metadata\?\.\[TEST_MARKER\] !== true/);
});
