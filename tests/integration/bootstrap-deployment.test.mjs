import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../../scripts/bootstrap_deployments.mjs", import.meta.url));
const placement = {
  room_name: "Area 1", bundle_name: "PC01", name: "Workspace 001",
  coordinate_x: -1, coordinate_y: 1, type: "WORKSTATION",
};
const validate = (deployments) => {
  const directory = mkdtempSync(join(tmpdir(), "ecube-deployment-validation-"));
  try {
    const path = join(directory, "deployment.json");
    writeFileSync(path, JSON.stringify({ deployments }));
    return spawnSync(process.execPath, [script, "--validate-only", `--config=${path}`], { encoding: "utf8" });
  } finally {
    rmSync(directory, { recursive: true });
  }
};

test("signed grid coordinates validate without database credentials", () => {
  const result = validate([placement]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Validated 1 deployments. No database writes attempted/);
});

test("duplicate cells use case-insensitive room names", () => {
  const result = validate([placement, { ...placement, room_name: "area 1", bundle_name: "PC02" }]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Duplicate cell/);
});

test("a bundle cannot occupy multiple input cells", () => {
  const result = validate([placement, { ...placement, bundle_name: "pc01", coordinate_x: 2 }]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Repeated bundle assignment/);
});

test("the same coordinate can be used in different rooms", () => {
  const result = validate([placement, { ...placement, room_name: "Area 2", bundle_name: "PC02" }]);
  assert.equal(result.status, 0, result.stderr);
});

test("invalid coordinates, types, names, and generated-ID fields are rejected", () => {
  for (const value of [
    { ...placement, coordinate_x: 1.5 },
    { ...placement, coordinate_y: 2147483648 },
    { ...placement, coordinate_x: "1" },
    { ...placement, type: "OTHER" },
    { ...placement, room_name: "" },
    { ...placement, id: "do-not-preserve" },
  ]) assert.notEqual(validate([value]).status, 0);
});
