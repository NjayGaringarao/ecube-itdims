import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../../scripts/bootstrap/bundles.mjs", import.meta.url));
const validate = (bundles) => {
  const directory = mkdtempSync(join(tmpdir(), "ecube-bundle-validation-"));
  const path = join(directory, "bundles.json");
  try {
    writeFileSync(path, JSON.stringify({ bundles }));
    return spawnSync(process.execPath, [script, "--validate-only", `--config=${path}`], { encoding: "utf8" });
  } finally {
    rmSync(directory, { recursive: true });
  }
};

test("empty relationships are valid and validation never needs database credentials", () => {
  const result = validate([{ name: "Empty bundle", user_ids: [], device_ids: [] }]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Validated 1 bundles and 0 device assignments/);
  assert.match(result.stdout, /No database writes attempted/);
});

test("case-insensitive duplicate names are rejected before database access", () => {
  const result = validate([
    { name: "Desk", user_ids: [], device_ids: [] },
    { name: "desk", user_ids: [], device_ids: [] },
  ]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Duplicate bundle name/);
});

test("a device cannot be claimed by multiple input bundles", () => {
  const result = validate([
    { name: "Desk A", user_ids: [], device_ids: ["__conflicting_device"] },
    { name: "Desk B", user_ids: [], device_ids: ["__conflicting_device"] },
  ]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /assigned to both Desk A and Desk B/);
});

test("missing arrays, duplicate links, and deployment input are rejected", () => {
  for (const bundle of [
    { name: "Desk", device_ids: [] },
    { name: "Desk", user_ids: ["duplicate", "duplicate"], device_ids: [] },
    { name: "Desk", user_ids: [], device_ids: [], deployment_id: "ignored" },
  ]) {
    assert.notEqual(validate([bundle]).status, 0);
  }
});
