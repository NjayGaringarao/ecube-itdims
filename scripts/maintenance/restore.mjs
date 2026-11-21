// Restore or safely resume a local application reconstruction backup.
import { stat } from "node:fs/promises";
import { basename, isAbsolute, join, resolve } from "node:path";
import { readBackupArchive } from "./lib/backup-contract.mjs";
import {
  getLocalSupabaseConfig,
  loadRootEnvironment,
  projectRoot,
} from "./lib/environment.mjs";
import {
  assertRestorableTarget,
  createMaintenanceClient,
  readAuthUsers,
  verifyRestoredState,
} from "./lib/restore-client.mjs";

const args = process.argv.slice(2);
let input = null;
let validateOnly = false;
for (let index = 0; index < args.length; index++) {
  const arg = args[index];
  if (arg === "--validate-only") {
    if (validateOnly) throw new Error("Specify --validate-only only once.");
    validateOnly = true;
    continue;
  }
  if (arg === "--input") {
    const value = args[++index];
    if (!value || value.startsWith("--"))
      throw new Error("--input requires a backup ZIP path.");
    if (input !== null) throw new Error("Specify --input only once.");
    input = value;
    continue;
  }
  if (arg.startsWith("--input=")) {
    const value = arg.slice("--input=".length);
    if (!value) throw new Error("--input requires a backup ZIP path.");
    if (input !== null) throw new Error("Specify --input only once.");
    input = value;
    continue;
  }
  throw new Error("Use --input <backup.zip> with optional --validate-only.");
}
if (input === null) throw new Error("Specify --input <backup.zip>.");

const directPath = resolve(input);
const directMetadata = await stat(directPath).catch(() => null);
const archivePath =
  directMetadata?.isFile() || isAbsolute(input) || input !== basename(input)
    ? directPath
    : join(projectRoot, "scripts", "maintenance", "backups", input);
const backup = await readBackupArchive(archivePath);
const counts = {
  users: backup.payloads.users.users.length,
  devices: backup.payloads.devices.devices.length,
  bundles: backup.payloads.bundles.bundles.length,
  deployments: backup.payloads.deployment.deployments.length,
};

if (validateOnly) {
  console.log(
    `Validated backup: ${counts.users} users, ${counts.devices} devices, ${counts.bundles} bundles, ${counts.deployments} deployments. No environment or database access attempted.`,
  );
  process.exit(0);
}

loadRootEnvironment();
const config = getLocalSupabaseConfig();
const client = createMaintenanceClient(config);

console.log(`Restore target: ${config.url}`);
console.log(`Backup source: ${backup.manifest.source.project_url}`);
console.log(`Backup created: ${backup.manifest.created_at}`);
console.log(
  `Records: ${counts.users} users, ${counts.devices} devices, ${counts.bundles} bundles, ${counts.deployments} deployments.`,
);
console.log(
  `Omitted: ${backup.manifest.omitted.system_logs} logs, ${backup.manifest.omitted.active_device_borrows} active borrows, ${backup.manifest.omitted.resolved_device_borrows} resolved borrows, ${backup.manifest.omitted.file_records} files.`,
);
console.log(
  "Original passwords and files are not restored. IT/Executive accounts use admin1.2; TL/Agent accounts use p@ssw0rd1234.",
);

const target = await assertRestorableTarget(client, backup);
console.log(target.empty ? "Target is empty; starting restore." : "Matching partial restore found; resuming.");

let usersCreated = 0;
let usersSkipped = 0;
for (const user of backup.payloads.users.users) {
  if (target.existingUserIds.has(user.id)) {
    usersSkipped++;
    continue;
  }
  const email = `${user.username}@gmail.com`;
  const before = await readAuthUsers(client);
  if (before.some((account) => account.email?.toLowerCase() === email))
    throw new Error(`Auth account ${user.username} appeared after preflight; restore stopped.`);
  const created = await client.auth.admin.createUser({
    email,
    password: user.password,
    email_confirm: true,
  });
  let account = created.data.user ?? null;
  if (created.error || !account) {
    const after = await readAuthUsers(client);
    account = after.find((candidate) => candidate.email?.toLowerCase() === email) ?? null;
    if (!account)
      throw new Error(`Auth creation failed for ${user.id}; no account was confirmed.`);
  }
  const values = {
    id: user.id,
    name: user.name,
    username: user.username,
    role: user.role,
    status: user.status,
  };
  const saved = await client.rpc("provision_user", {
    p_auth: account.id,
    p_values: values,
    p_source: "application-restore",
  });
  if (saved.error) {
    const check = await client
      .from("user")
      .select("id,auth_id")
      .eq("auth_id", account.id)
      .maybeSingle();
    if (!check.error && check.data?.id === user.id) {
      usersCreated++;
      continue;
    }
    if (!check.error && !check.data) {
      const cleanup = await client.auth.admin.deleteUser(account.id);
      if (cleanup.error)
        throw new Error(`Profile restore failed for ${user.id}; Auth cleanup needs review.`);
    }
    throw new Error(`Profile restore failed for ${user.id}; restore stopped.`);
  }
  usersCreated++;
}

let devicesCreated = 0;
let devicesSkipped = 0;
for (const device of backup.payloads.devices.devices) {
  if (target.existingDeviceIds.has(device.id)) {
    devicesSkipped++;
    continue;
  }
  const result = await client.rpc("restore_device", { p_values: device });
  if (result.error) {
    const check = await client
      .from("device")
      .select("id,type,brand,model,serial_no,condition,status")
      .eq("id", device.id)
      .maybeSingle();
    if (!check.error && JSON.stringify(check.data) === JSON.stringify(device)) {
      devicesCreated++;
      continue;
    }
    throw new Error(`Device restore failed for ${device.id}; restore stopped.`);
  }
  devicesCreated++;
}

let bundlesCreated = 0;
let bundlesSkipped = 0;
for (const bundle of backup.payloads.bundles.bundles) {
  if (target.existingBundleNames.has(bundle.name.toLowerCase())) {
    bundlesSkipped++;
    continue;
  }
  const result = await client.rpc("restore_bundle", { p_values: bundle });
  if (result.error) {
    const reconciled = await assertRestorableTarget(client, backup);
    if (reconciled.existingBundleNames.has(bundle.name.toLowerCase())) {
      bundlesCreated++;
      continue;
    }
    throw new Error(`Bundle restore failed for ${bundle.name}; restore stopped.`);
  }
  if (result.data?.created === false) bundlesSkipped++;
  else bundlesCreated++;
}

let deploymentsCreated = 0;
let deploymentsSkipped = 0;
for (const deployment of backup.payloads.deployment.deployments) {
  if (target.existingDeploymentBundles.has(deployment.bundle_name.toLowerCase())) {
    deploymentsSkipped++;
    continue;
  }
  const result = await client.rpc("restore_deployment", { p_values: deployment });
  if (result.error) {
    const reconciled = await assertRestorableTarget(client, backup);
    if (
      reconciled.existingDeploymentBundles.has(
        deployment.bundle_name.toLowerCase(),
      )
    ) {
      deploymentsCreated++;
      continue;
    }
    throw new Error(
      `Deployment restore failed for ${deployment.bundle_name}; restore stopped.`,
    );
  }
  if (result.data?.created === false) deploymentsSkipped++;
  else deploymentsCreated++;
}

await verifyRestoredState(client, backup.payloads);
console.log(
  `Users: ${usersCreated} created, ${usersSkipped} matching. Devices: ${devicesCreated} created, ${devicesSkipped} matching.`,
);
console.log(
  `Bundles: ${bundlesCreated} created, ${bundlesSkipped} matching. Deployments: ${deploymentsCreated} created, ${deploymentsSkipped} matching.`,
);
console.log("Restore verified successfully.");
