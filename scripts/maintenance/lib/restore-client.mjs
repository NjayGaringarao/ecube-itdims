import { createClient } from "@supabase/supabase-js";
import { restorationPassword, validatePayloads } from "./backup-contract.mjs";

const pageSize = 1000;

export function createMaintenanceClient({ url, key }) {
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function readAll(client, table, columns, order = "id") {
  const rows = [];
  for (let offset = 0; ; offset += pageSize) {
    const result = await client
      .from(table)
      .select(columns)
      .order(order)
      .range(offset, offset + pageSize - 1);
    if (result.error) throw new Error(`Unable to read ${table}.`);
    rows.push(...result.data);
    if (result.data.length < pageSize) return rows;
  }
}

export async function readAuthUsers(client) {
  const users = [];
  for (let page = 1; ; page++) {
    const result = await client.auth.admin.listUsers({ page, perPage: pageSize });
    if (result.error) throw new Error("Unable to read Auth users.");
    users.push(...result.data.users);
    if (result.data.users.length < pageSize) return users;
  }
}

const exactCount = async (client, table, configure = (query) => query) => {
  const result = await configure(
    client.from(table).select("*", { count: "exact", head: true }),
  );
  if (result.error || result.count === null)
    throw new Error(
      `Unable to count ${table}${result.error?.code ? ` (${result.error.code})` : ""}.`,
    );
  return result.count;
};

export async function readSourceState(client) {
  const [
    users,
    authUsers,
    rooms,
    devices,
    bundles,
    memberships,
    deployments,
    activeBorrows,
    resolvedBorrows,
    systemLogs,
    fileRecords,
  ] = await Promise.all([
    readAll(client, "user", "id,auth_id,name,role,status,picture_file_id"),
    readAuthUsers(client),
    readAll(client, "room", "id,name"),
    readAll(client, "device", "id,bundle_id,type,brand,model,serial_no,condition,status"),
    readAll(client, "bundle", "id,name,deployment_id"),
    readAll(client, "user_bundle", "id,user_id,bundle_id"),
    readAll(client, "deployment", "id,room_id,name,coordinate_x,coordinate_y,type"),
    exactCount(client, "device_borrow", (query) => query.is("resolved_at", null)),
    exactCount(client, "device_borrow", (query) => query.not("resolved_at", "is", null)),
    exactCount(client, "system_log"),
    exactCount(client, "file"),
  ]);

  const accountById = new Map(authUsers.map((account) => [account.id, account]));
  const profileAuthIds = new Set(users.map((user) => user.auth_id));
  const extraAccounts = authUsers.filter((account) => !profileAuthIds.has(account.id));
  if (extraAccounts.length)
    throw new Error("Auth contains accounts without public profiles; backup aborted.");

  const userPayload = users.map((user) => {
    const account = accountById.get(user.auth_id);
    const email = account?.email?.toLowerCase();
    if (!email?.endsWith("@gmail.com"))
      throw new Error(`User ${user.id} has an unavailable or invalid Auth account.`);
    return {
      id: user.id,
      name: user.name,
      username: email.slice(0, -"@gmail.com".length),
      password: restorationPassword(user.role),
      role: user.role,
      status: user.status,
    };
  });

  const bundleById = new Map(bundles.map((bundle) => [bundle.id, bundle]));
  const roomById = new Map(rooms.map((room) => [room.id, room]));
  const deploymentById = new Map(
    deployments.map((deployment) => [deployment.id, deployment]),
  );

  const bundlePayload = bundles.map((bundle) => ({
    name: bundle.name,
    user_ids: memberships
      .filter((membership) => membership.bundle_id === bundle.id)
      .map((membership) => membership.user_id),
    device_ids: devices
      .filter((device) => device.bundle_id === bundle.id)
      .map((device) => device.id),
  }));

  const deploymentPayload = bundles
    .filter((bundle) => bundle.deployment_id)
    .map((bundle) => {
      const deployment = deploymentById.get(bundle.deployment_id);
      const room = deployment && roomById.get(deployment.room_id);
      if (!deployment || !room)
        throw new Error(`Bundle ${bundle.name} has an invalid deployment relationship.`);
      return {
        room_name: room.name,
        bundle_name: bundle.name,
        name: deployment.name,
        coordinate_x: deployment.coordinate_x,
        coordinate_y: deployment.coordinate_y,
        type: deployment.type,
      };
    });

  if (deployments.some((deployment) => ![...bundleById.values()].some(
    (bundle) => bundle.deployment_id === deployment.id,
  )))
    throw new Error("An unoccupied deployment cannot be represented by the backup format.");

  const payloads = validatePayloads({
    users: { users: userPayload },
    devices: {
      devices: devices.map((device) => ({
        id: device.id,
        type: device.type,
        brand: device.brand,
        model: device.model,
        serial_no: device.serial_no,
        condition: device.condition,
        status: device.status,
      })),
    },
    bundles: { bundles: bundlePayload },
    deployment: { deployments: deploymentPayload },
  });

  return {
    payloads,
    rooms: rooms.map(({ id, name }) => ({ id, name })),
    omitted: {
      system_logs: systemLogs,
      active_device_borrows: activeBorrows,
      resolved_device_borrows: resolvedBorrows,
      profile_pictures: users.filter((user) => user.picture_file_id).length,
      file_records: fileRecords,
    },
  };
}

export const reconstructableSignature = (state) =>
  JSON.stringify({ payloads: state.payloads, rooms: state.rooms, omitted: state.omitted });

const comparableUser = (user) => ({
  id: user.id,
  name: user.name,
  username: user.username,
  role: user.role,
  status: user.status,
});

export async function assertRestorableTarget(client, backup, fingerprint) {
  const [users, authUsers, rooms, devices, bundles, memberships, deployments, borrows, loans, files, printCandidates, logs] =
    await Promise.all([
      readAll(client, "user", "id,auth_id,name,role,status,picture_file_id"),
      readAuthUsers(client),
      readAll(client, "room", "id,name"),
      readAll(client, "device", "id,bundle_id,type,brand,model,serial_no,condition,status"),
      readAll(client, "bundle", "id,name,deployment_id"),
      readAll(client, "user_bundle", "id,user_id,bundle_id"),
      readAll(client, "deployment", "id,room_id,name,coordinate_x,coordinate_y,type"),
      readAll(client, "borrow", "id"),
      readAll(client, "device_borrow", "id"),
      readAll(client, "file", "id"),
      readAll(client, "sticker_print_candidate", "device_id", "device_id"),
      readAll(client, "system_log", "id,metadata"),
    ]);

  const expectedRooms = new Map(backup.manifest.rooms.map((room) => [room.id, room.name]));
  if (
    rooms.length !== expectedRooms.size ||
    rooms.some((room) => expectedRooms.get(room.id) !== room.name)
  )
    throw new Error("Target rooms do not exactly match the backup manifest.");
  if (borrows.length || loans.length || files.length || printCandidates.length)
    throw new Error(
      "Target contains borrow, file, or pending print records and cannot be restored.",
    );
  if (
    logs.some(
      (log) =>
        !["initial-provisioning", "application-restore"].includes(
          log.metadata?.source,
        ),
    )
  )
    throw new Error("Target contains unrelated system logs.");

  const expectedUsers = new Map(
    backup.payloads.users.users.map((user) => [user.id, comparableUser(user)]),
  );
  const accountById = new Map(authUsers.map((account) => [account.id, account]));
  const linkedAuth = new Set();
  for (const user of users) {
    const expected = expectedUsers.get(user.id);
    const account = accountById.get(user.auth_id);
    if (
      !expected ||
      user.picture_file_id !== null ||
      !account?.email ||
      account.email.toLowerCase() !== `${expected.username}@gmail.com` ||
      user.name !== expected.name ||
      user.role !== expected.role ||
      user.status !== expected.status
    )
      throw new Error(`Target user ${user.id} differs from the backup.`);
    linkedAuth.add(user.auth_id);
  }
  for (const account of authUsers) {
    if (linkedAuth.has(account.id)) continue;
    const expected = backup.payloads.users.users.find(
      (user) =>
        account.email?.toLowerCase() === `${user.username}@gmail.com`,
    );
    if (
      !expected ||
      account.app_metadata?.restore_operation !== fingerprint
    )
      throw new Error("Target contains an unlinked or extra Auth account.");
  }

  const expectedDevices = new Map(
    backup.payloads.devices.devices.map((device) => [device.id, device]),
  );
  const bundleNameById = new Map(bundles.map((bundle) => [bundle.id, bundle.name]));
  const expectedBundles = new Map(
    backup.payloads.bundles.bundles.map((bundle) => [bundle.name.toLowerCase(), bundle]),
  );
  for (const device of devices) {
    const { bundle_id: bundleId, ...actual } = device;
    const expected = expectedDevices.get(device.id);
    if (!expected || JSON.stringify(actual) !== JSON.stringify(expected))
      throw new Error(`Target device ${device.id} differs from the backup.`);
    if (bundleId) {
      const expectedBundle = expectedBundles.get(bundleNameById.get(bundleId)?.toLowerCase());
      if (!expectedBundle?.device_ids.includes(device.id))
        throw new Error(`Target assignment for ${device.id} differs from the backup.`);
    }
  }

  for (const bundle of bundles) {
    const expected = expectedBundles.get(bundle.name.toLowerCase());
    if (!expected) throw new Error(`Target bundle ${bundle.name} is not in the backup.`);
    const actualUsers = memberships
      .filter((membership) => membership.bundle_id === bundle.id)
      .map((membership) => membership.user_id)
      .sort();
    const actualDevices = devices
      .filter((device) => device.bundle_id === bundle.id)
      .map((device) => device.id)
      .sort();
    if (
      JSON.stringify(actualUsers) !== JSON.stringify(expected.user_ids) ||
      JSON.stringify(actualDevices) !== JSON.stringify(expected.device_ids)
    )
      throw new Error(`Target bundle ${bundle.name} differs from the backup.`);
  }

  const expectedDeployments = new Map(
    backup.payloads.deployment.deployments.map((deployment) => [
      deployment.bundle_name.toLowerCase(),
      deployment,
    ]),
  );
  const roomNameById = new Map(rooms.map((room) => [room.id, room.name]));
  for (const deployment of deployments) {
    const bundle = bundles.find((item) => item.deployment_id === deployment.id);
    const expected = bundle && expectedDeployments.get(bundle.name.toLowerCase());
    if (
      !bundle ||
      !expected ||
      roomNameById.get(deployment.room_id) !== expected.room_name ||
      deployment.name !== expected.name ||
      deployment.coordinate_x !== expected.coordinate_x ||
      deployment.coordinate_y !== expected.coordinate_y ||
      deployment.type !== expected.type
    )
      throw new Error(`Target deployment ${deployment.id} differs from the backup.`);
  }

  return {
    existingUserIds: new Set(users.map((user) => user.id)),
    authIdByUserId: new Map(users.map((user) => [user.id, user.auth_id])),
    existingDeviceIds: new Set(devices.map((device) => device.id)),
    existingBundleNames: new Set(bundles.map((bundle) => bundle.name.toLowerCase())),
    existingDeploymentBundles: new Set(
      bundles.filter((bundle) => bundle.deployment_id).map((bundle) => bundle.name.toLowerCase()),
    ),
    empty:
      !users.length &&
      !authUsers.length &&
      !devices.length &&
      !bundles.length &&
      !deployments.length,
  };
}

export async function verifyRestoredState(client, payloads) {
  const state = await readSourceState(client);
  if (JSON.stringify(state.payloads) !== JSON.stringify(payloads))
    throw new Error("Restored application state does not match the backup.");
}
