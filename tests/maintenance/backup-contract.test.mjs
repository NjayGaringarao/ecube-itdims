import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { strToU8, zipSync } from "fflate";
import {
  backupFormat,
  backupVersion,
  createBackupArchive,
  payloadFiles,
  readBackupArchive,
  serializeJson,
  sha256,
  validatePayloads,
} from "../../scripts/maintenance/lib/backup-contract.mjs";

const payloads = () => ({
  users: {
    users: [
      {
        id: "2026-01-0001",
        name: "Administrator",
        username: "administrator",
        password: "admin1.2",
        role: "IT",
        status: "ACTIVE",
      },
      {
        id: "2026-01-0002",
        name: "Agent",
        username: "agent.one",
        password: "p@ssw0rd1234",
        role: "AGENT",
        status: "ACTIVE",
      },
    ],
  },
  devices: {
    devices: [
      {
        id: "M-0001",
        type: "MACHINE",
        brand: null,
        model: null,
        serial_no: null,
        condition: "GOOD",
        status: "INVENTORY",
      },
    ],
  },
  bundles: {
    bundles: [
      {
        name: "AG-PC01",
        user_ids: ["2026-01-0002"],
        device_ids: ["M-0001"],
      },
    ],
  },
  deployment: {
    deployments: [
      {
        room_name: "Area 1",
        bundle_name: "AG-PC01",
        name: "Station 1",
        coordinate_x: 0,
        coordinate_y: 0,
        type: "WORKSTATION",
      },
    ],
  },
});

const writeBackup = async (directory, values = payloads()) => {
  const text = {
    "users.json": serializeJson(values.users),
    "devices.json": serializeJson(values.devices),
    "bundles.json": serializeJson(values.bundles),
    "deployment.json": serializeJson(values.deployment),
  };
  const manifest = {
    format: backupFormat,
    version: backupVersion,
    created_at: "2026-11-21T00:00:00.000Z",
    source: { project_url: "http://127.0.0.1:54321", migration: "956" },
    rooms: [{ id: "00000000-0000-4000-8000-000000000001", name: "Area 1" }],
    files: Object.fromEntries(
      payloadFiles.map((name) => [
        name,
        {
          sha256: sha256(text[name]),
          records:
            name === "users.json"
              ? values.users.users.length
              : name === "devices.json"
                ? values.devices.devices.length
                : name === "bundles.json"
                  ? values.bundles.bundles.length
                  : values.deployment.deployments.length,
        },
      ]),
    ),
    omitted: {
      system_logs: 1,
      active_device_borrows: 1,
      resolved_device_borrows: 0,
      profile_pictures: 0,
      file_records: 0,
    },
  };
  const contents = {
    "manifest.json": serializeJson(manifest),
    ...text,
  };
  const path = join(directory, "backup.zip");
  await writeFile(path, createBackupArchive(contents));
  return { path, contents };
};

test("validates a complete backup package", async () => {
  const directory = await mkdtemp(join(tmpdir(), "ecube-backup-contract-"));
  try {
    const { path } = await writeBackup(directory);
    const backup = await readBackupArchive(path);
    assert.equal(backup.payloads.users.users.length, 2);
    assert.equal(backup.payloads.devices.devices[0].id, "M-0001");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("validation-only command does not require Supabase environment", async () => {
  const directory = await mkdtemp(join(tmpdir(), "ecube-backup-contract-"));
  try {
    const { path } = await writeBackup(directory);
    const environment = { ...process.env };
    for (const name of [
      "SUPABASE_URL",
      "SUPABASE_PROJECT_URL",
      "NEXT_PUBLIC_SUPABASE_URL",
      "SUPABASE_SECRET_KEY",
    ])
      delete environment[name];
    const result = spawnSync(
      process.execPath,
      [
        "scripts/maintenance/restore.mjs",
        "--input",
        path,
        "--validate-only",
      ],
      { cwd: process.cwd(), env: environment, encoding: "utf8" },
    );
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /No environment or database access attempted/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("resolves a bare archive filename from the default backup directory", async () => {
  const directory = await mkdtemp(join(tmpdir(), "ecube-backup-contract-"));
  const backupDirectory = join(
    process.cwd(),
    "scripts",
    "maintenance",
    "backups",
  );
  const filename = `contract-test-${randomUUID()}.zip`;
  const defaultPath = join(backupDirectory, filename);
  try {
    const { path } = await writeBackup(directory);
    await mkdir(backupDirectory, { recursive: true });
    await copyFile(path, defaultPath);
    const result = spawnSync(
      process.execPath,
      [
        "scripts/maintenance/restore.mjs",
        "--input",
        filename,
        "--validate-only",
      ],
      { cwd: process.cwd(), encoding: "utf8" },
    );
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Validated backup/);
  } finally {
    await rm(defaultPath, { force: true });
    await rm(directory, { recursive: true, force: true });
  }
});

test("rejects corruption and unsupported files", async () => {
  const directory = await mkdtemp(join(tmpdir(), "ecube-backup-contract-"));
  try {
    const { path, contents } = await writeBackup(directory);
    await writeFile(
      path,
      createBackupArchive({ ...contents, "devices.json": "{}\n" }),
    );
    await assert.rejects(() => readBackupArchive(path), /checksum/);

    const unsupported = Object.fromEntries(
      Object.entries({ ...contents, "extra.json": "{}\n" }).map(([name, value]) => [
        name,
        strToU8(value),
      ]),
    );
    await writeFile(path, zipSync(unsupported));
    await assert.rejects(() => readBackupArchive(path), /unsupported entry/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("enforces role passwords and cross references", () => {
  const wrongPassword = payloads();
  wrongPassword.users.users[1].password = "admin1.2";
  assert.throws(() => validatePayloads(wrongPassword), /required role password/);

  const missingDevice = payloads();
  missingDevice.bundles.bundles[0].device_ids = ["M-9999"];
  assert.throws(() => validatePayloads(missingDevice), /missing device/);
});
