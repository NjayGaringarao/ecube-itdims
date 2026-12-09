// Restore or safely resume a local application reconstruction backup.
import { stat } from "node:fs/promises";
import { basename, isAbsolute, join, resolve } from "node:path";
import {
  readBackupArchive,
  restoreFingerprint,
} from "./lib/backup-contract.mjs";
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
  active_device_borrows: backup.payloads.borrows.device_borrows.length,
};
const legacyBorrowWarning =
  backup.manifest.version === 1
    ? `Legacy v1 backup: active borrow rows and their creation events were not included and cannot be restored. This restore will have no active borrows. The source reported ${backup.manifest.omitted.active_device_borrows} active and ${backup.manifest.omitted.resolved_device_borrows} returned borrows omitted.`
    : null;

if (validateOnly) {
  console.log(
    `Validated backup: ${counts.users} users, ${counts.devices} devices, ${counts.bundles} bundles, ${counts.deployments} deployments, ${counts.active_device_borrows} active borrows. No environment or database access attempted.`,
  );
  if (legacyBorrowWarning) console.warn(legacyBorrowWarning);
  process.exit(0);
}

loadRootEnvironment();
const config = getLocalSupabaseConfig();
const client = createMaintenanceClient(config);
const fingerprint = restoreFingerprint(backup);

console.log(`Restore target: ${config.url}`);
console.log(`Backup source: ${backup.manifest.source.project_url}`);
console.log(`Backup created: ${backup.manifest.created_at}`);
console.log(
  `Records: ${counts.users} users, ${counts.devices} devices, ${counts.bundles} bundles, ${counts.deployments} deployments, ${counts.active_device_borrows} active borrows.`,
);
console.log(
  `Omitted: ${backup.manifest.omitted.system_logs} unrelated or returned-history logs, ${backup.manifest.omitted.file_records} files.`,
);
console.log(
  "Returned-borrow history, unrelated historical system logs, original passwords, and files are not restored.",
);
if (legacyBorrowWarning) console.warn(legacyBorrowWarning);
console.log(
  "Original passwords and files are not restored. IT/Executive accounts use admin1.2; TL/Agent accounts use p@ssw0rd1234.",
);

const target = await assertRestorableTarget(client, backup, fingerprint);
console.log(target.empty ? "Target is empty; starting restore." : "Matching partial restore found; resuming.");

const authUsers = await readAuthUsers(client);
const accountByEmail = new Map(
  authUsers.map((account) => [account.email?.toLowerCase(), account]),
);
const authIdByUserId = new Map();
const createdAuthIds = [];
for (const user of backup.payloads.users.users) {
  if (target.existingUserIds.has(user.id)) {
    authIdByUserId.set(user.id, target.authIdByUserId.get(user.id));
    continue;
  }
  const email = `${user.username}@gmail.com`;
  let account = accountByEmail.get(email);
  if (account) {
    if (account.app_metadata?.restore_operation !== fingerprint)
      throw new Error(
        `Unlinked Auth account for ${user.id} is not attributable to this restore.`,
      );
  } else {
    const created = await client.auth.admin.createUser({
      email,
      password: user.password,
      email_confirm: true,
      app_metadata: { restore_operation: fingerprint },
    });
    account = created.data.user ?? null;
    if (created.error || !account) {
      const after = await readAuthUsers(client);
      account = after.find(
        (candidate) => candidate.email?.toLowerCase() === email,
      ) ?? null;
      if (
        !account ||
        account.app_metadata?.restore_operation !== fingerprint
      )
        throw new Error(`Auth creation failed for ${user.id}; no attributable account was confirmed.`);
      accountByEmail.set(email, account);
    } else {
      createdAuthIds.push(account.id);
      accountByEmail.set(email, account);
    }
  }
  authIdByUserId.set(user.id, account.id);
}

const rpcUsers = backup.payloads.users.users.map((user) => ({
  id: user.id,
  auth_id: authIdByUserId.get(user.id),
  name: user.name,
  username: user.username,
  role: user.role,
  status: user.status,
}));
const rpcResult = await client.rpc("restore_application", {
  p_rooms: backup.manifest.rooms,
  p_users: rpcUsers,
  p_devices: backup.payloads.devices.devices,
  p_bundles: backup.payloads.bundles.bundles,
  p_deployments: backup.payloads.deployment.deployments,
  p_device_borrows: backup.payloads.borrows.device_borrows,
  p_package_fingerprint: fingerprint,
});

const countFields = [
  "users",
  "devices",
  "bundles",
  "memberships",
  "device_assignments",
  "deployments",
  "active_device_borrows",
];
const rpcCounts = rpcResult.data?.counts;
const validRpcCounts =
  rpcCounts &&
  countFields.every(
    (field) =>
      Number.isInteger(rpcCounts[field]) && rpcCounts[field] >= 0,
  );
const validRpcResult =
  !rpcResult.error &&
  typeof rpcResult.data?.created === "boolean" &&
  validRpcCounts &&
  rpcResult.data.created ===
    (rpcCounts.users +
      rpcCounts.devices +
      rpcCounts.bundles +
      rpcCounts.deployments +
      rpcCounts.active_device_borrows >
      0);

let uncertainRpcOutcome = false;
if (!validRpcResult) {
  const rpcErrorMessage = rpcResult.error?.message
    ? `: ${rpcResult.error.message}`
    : "";
  try {
    await assertRestorableTarget(client, backup, fingerprint);
    await verifyRestoredState(client, backup.payloads);
    uncertainRpcOutcome = true;
  } catch {
    for (const authId of createdAuthIds) {
      const profile = await client
        .from("user")
        .select("id")
        .eq("auth_id", authId)
        .maybeSingle();
      if (profile.error)
        throw new Error(
          "Restore RPC failed and Auth cleanup safety could not be verified; retry with the same backup.",
        );
      if (profile.data) continue;
      const cleanup = await client.auth.admin.deleteUser(authId);
      if (cleanup.error)
        throw new Error(
          "Restore RPC failed and an Auth account created by this attempt could not be removed; retry with the same backup.",
        );
    }
    throw new Error(
      rpcResult.error
        ? `Application restore failed${rpcErrorMessage}; no matching committed restore was verified.`
        : "Application restore returned an invalid result; no matching committed restore was verified.",
    );
  }
}

await verifyRestoredState(client, backup.payloads);

const markedAccounts = (await readAuthUsers(client)).filter(
  (account) =>
    account.app_metadata?.restore_operation === fingerprint,
);
for (const account of markedAccounts) {
  const appMetadata = { ...account.app_metadata };
  delete appMetadata.restore_operation;
  const updated = await client.auth.admin.updateUserById(account.id, {
    app_metadata: appMetadata,
  });
  if (updated.error)
    throw new Error(
      "Application restore is committed and verified, but a temporary Auth restore marker could not be cleared; rerun the same restore to retry cleanup.",
    );
}

if (uncertainRpcOutcome) {
  console.log("The RPC response was uncertain; the matching restored state was verified.");
} else {
  console.log(
    `New records: ${rpcCounts.users} users, ${rpcCounts.devices} devices, ${rpcCounts.bundles} bundles, ${rpcCounts.deployments} deployments, ${rpcCounts.active_device_borrows} active borrows.`,
  );
}
console.log("Restore verified successfully.");
