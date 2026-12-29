import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const firstMigrationPath = new URL("../supabase/migrations/20261112180000_aibos_sales_favorites_audit.sql", import.meta.url);
const baselinePath = new URL("../supabase/baseline/20261112_pre_first_migration_schema.sql", import.meta.url);
const auditPath = new URL("../docs/AIBOSX_CLEAN_MIGRATION_REPLAY_BASELINE_BLOCKER_2026-12-13.md", import.meta.url);

test("historical migration replay remains fail-closed until an authoritative pre-migration baseline exists", () => {
  assert.equal(existsSync(baselinePath), false, "Do not silently substitute a current-state schema dump for the missing historical baseline.");
  const first = readFileSync(firstMigrationPath, "utf8");
  assert.match(first, /alter\s+table\s+public\.sales/i);
  assert.match(first, /alter\s+table\s+public\.products/i);
  assert.match(first, /alter\s+table\s+public\.audit_log/i);
  assert.match(first, /alter\s+table\s+public\.purchases/i);
  assert.doesNotMatch(first, /create\s+table\s+(if\s+not\s+exists\s+)?public\.(sales|products|audit_log|purchases)\b/i);
  const audit = readFileSync(auditPath, "utf8");
  assert.match(audit, /BLOCKED — authoritative pre-migration baseline missing/);
  assert.match(audit, /Do not use a present-day preview or production schema dump/);
});
