// Create a local-only application reconstruction backup.
import { open, mkdir, readdir, rename, rm, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  backupFormat,
  backupVersion,
  createBackupArchive,
  payloadFiles,
  serializeJson,
  sha256,
} from "./lib/backup-contract.mjs";
import {
  getLocalSupabaseConfig,
  loadRootEnvironment,
  projectRoot,
} from "./lib/environment.mjs";
import {
  createMaintenanceClient,
  readSourceState,
  reconstructableSignature,
} from "./lib/restore-client.mjs";

const args = process.argv.slice(2);
let output = null;
for (let index = 0; index < args.length; index++) {
  const arg = args[index];
  if (arg === "--output") {
    const value = args[++index];
    if (!value || value.startsWith("--"))
      throw new Error("--output requires a parent directory path.");
    if (output !== null) throw new Error("Specify --output only once.");
    output = value;
    continue;
  }
  if (arg.startsWith("--output=")) {
    const value = arg.slice("--output=".length);
    if (!value) throw new Error("--output requires a parent directory path.");
    if (output !== null) throw new Error("Specify --output only once.");
    output = value;
    continue;
  }
  throw new Error("Use optional --output <parent-directory>.");
}

const dateParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
}).formatToParts(new Date());

const part = (type) => dateParts.find((item) => item.type === type)?.value;

const stamp = `${part("year")}-${part("month")}-${part("day")}-${part("hour")}${part("minute")}${part("second")}`;

const parent = output
  ? resolve(output)
  : join(projectRoot, "scripts", "maintenance", "backups");

  const target = join(parent, `ecube-itdims-backup-${stamp}.zip`);

loadRootEnvironment();

const config = getLocalSupabaseConfig();

const client = createMaintenanceClient(config);

console.log(`Reading local application state from ${config.url}.`);

const first = await readSourceState(client);

const second = await readSourceState(client);

if (reconstructableSignature(first) !== reconstructableSignature(second))
  throw new Error(
    "Application state changed during backup; stop writes and retry.",
  );

const existing = await stat(target).catch(() => null);

if (existing) throw new Error(`Backup destination already exists: ${target}`);

await mkdir(parent, { recursive: true, mode: 0o700 });

const payloadValues = {
  "users.json": second.payloads.users,
  "devices.json": second.payloads.devices,
  "bundles.json": second.payloads.bundles,
  "deployment.json": second.payloads.deployment,
  "device-borrows.json": second.payloads.borrows,
};

const payloadText = Object.fromEntries(
  payloadFiles.map((name) => [name, serializeJson(payloadValues[name])]),
);

const migrations = await readdir(join(projectRoot, "supabase", "migrations"));

const latestMigration = migrations
  .map((name) => name.match(/^(\d+)_/)?.[1])
  .filter(Boolean)
  .sort((left, right) => Number(left) - Number(right))
  .at(-1);

  if (!latestMigration)
    throw new Error("Unable to identify the current migration version.");

  const manifest = {
  format: backupFormat,
  version: backupVersion,
  created_at: new Date().toISOString(),
  source: {
    project_url: config.url,
    migration: latestMigration,
  },
  rooms: second.rooms,
  included: {
    active_device_borrows: second.payloads.borrows.device_borrows.length,
  },
  files: {
    "users.json": {
      sha256: sha256(payloadText["users.json"]),
      records: second.payloads.users.users.length,
    },
    "devices.json": {
      sha256: sha256(payloadText["devices.json"]),
      records: second.payloads.devices.devices.length,
    },
    "bundles.json": {
      sha256: sha256(payloadText["bundles.json"]),
      records: second.payloads.bundles.bundles.length,
    },
    "deployment.json": {
      sha256: sha256(payloadText["deployment.json"]),
      records: second.payloads.deployment.deployments.length,
    },
    "device-borrows.json": {
      sha256: sha256(payloadText["device-borrows.json"]),
      records: second.payloads.borrows.device_borrows.length,
    },
  },
  omitted: second.omitted,
};

const archive = createBackupArchive({
  "manifest.json": serializeJson(manifest),
  ...payloadText,
});

const temporary = `${target}.tmp`;

try {
  const handle = await open(temporary, "wx", 0o600);

  try {
    await handle.writeFile(archive);
    await handle.sync();
  } finally {
    await handle.close();
  }
  await rename(temporary, target);
} catch (error) {
  await rm(temporary, { force: true });
  throw error;
}

const { error: auditError } = await client.rpc("record_application_backup", {
  p_counts: {
    users: manifest.files["users.json"].records,
    devices: manifest.files["devices.json"].records,
    bundles: manifest.files["bundles.json"].records,
    deployments: manifest.files["deployment.json"].records,
    active_device_borrows: manifest.included.active_device_borrows,
  },
  p_omitted: manifest.omitted,
});
if (auditError)
  throw new Error(
    `Backup created at ${target}, but its audit event could not be recorded. Verify the System Logs before retrying.`,
  );

console.log(`Backup created: ${target}`);
console.log(
  `Records: ${manifest.files["users.json"].records} users, ${manifest.files["devices.json"].records} devices, ${manifest.files["bundles.json"].records} bundles, ${manifest.files["deployment.json"].records} deployments.`,
);
console.log(
  `Included: ${manifest.included.active_device_borrows} active borrows. Omitted: ${manifest.omitted.system_logs} unrelated or returned-history logs, ${manifest.omitted.file_records} files (${manifest.omitted.profile_pictures} profile pictures).`,
);
