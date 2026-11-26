import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { strToU8, unzipSync, zipSync } from "fflate";

export const backupFormat = "ecube-itdims-application-backup";
export const backupVersion = 1;
export const payloadFiles = [
  "users.json",
  "devices.json",
  "bundles.json",
  "deployment.json",
];
export const archiveFiles = ["manifest.json", ...payloadFiles];
export const maximumPayloadBytes = 100 * 1024 * 1024;
export const maximumArchiveBytes =
  archiveFiles.length * maximumPayloadBytes + 1024 * 1024;

export const roles = ["EXECUTIVE", "TL", "IT", "AGENT"];
export const statuses = ["ACTIVE", "INACTIVE"];
export const deviceTypes = [
  "MACHINE",
  "KEYBOARD",
  "MOUSE",
  "HEADSET",
  "WEBCAM",
  "ROUTER",
  "SWITCH",
  "FIREWALL",
  "LOAD_BALANCER",
  "CHAIR",
  "NETWORK_CABINET",
  "PSU",
];
export const deviceConditions = ["NEW", "GOOD", "FAIR", "POOR"];
export const deviceStatuses = ["INVENTORY", "FOR_DISPOSAL", "DISPOSED"];
export const deploymentTypes = ["WORKSTATION", "NETWORK"];

const usernamePattern = /^[a-z0-9]+(?:[._][a-z0-9]+)*$/;
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const restorationPassword = (role) =>
  role === "IT" || role === "EXECUTIVE" ? "admin1.2" : "p@ssw0rd1234";

const isObject = (value) =>
  !!value && typeof value === "object" && !Array.isArray(value);

const exactKeys = (value, keys, label) => {
  if (!isObject(value)) throw new Error(`${label} must be an object.`);
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  if (
    actual.length !== expected.length ||
    actual.some((key, index) => key !== expected[index])
  )
    throw new Error(`${label} has missing or unsupported fields.`);
};

const requiredText = (value, label, maximum = 120) => {
  if (
    typeof value !== "string" ||
    !value ||
    value !== value.trim() ||
    value.length > maximum
  )
    throw new Error(`${label} must be nonempty trimmed text.`);
  return value;
};

const nullableText = (value, label, maximum = 120) => {
  if (value === null) return null;
  return requiredText(value, label, maximum);
};

const unique = (values, label, normalize = (value) => value) => {
  const seen = new Set();
  for (const value of values) {
    const key = normalize(value);
    if (seen.has(key)) throw new Error(`Duplicate ${label}: ${value}.`);
    seen.add(key);
  }
};

const compare = (left, right) => (left < right ? -1 : left > right ? 1 : 0);

export const serializeJson = (value) => `${JSON.stringify(value, null, 2)}\n`;

export const sha256 = (value) =>
  createHash("sha256").update(value).digest("hex");

export const restoreFingerprint = (backup) =>
  sha256(
    serializeJson({
      format: backupFormat,
      version: backupVersion,
      manifest: backup.manifest,
      payloads: backup.payloads,
    }),
  );

export function createBackupArchive(contents) {
  exactKeys(contents, archiveFiles, "Backup archive contents");
  const entries = {};
  for (const name of archiveFiles) {
    if (typeof contents[name] !== "string")
      throw new Error(`Backup file ${name} must be text.`);
    const encoded = strToU8(contents[name]);
    if (encoded.byteLength > maximumPayloadBytes)
      throw new Error(`Backup file ${name} exceeds the size limit.`);
    entries[name] = encoded;
  }
  return zipSync(entries, { level: 6 });
}

export function normalizePayloads(payloads) {
  return {
    users: {
      users: [...payloads.users.users].sort((a, b) => compare(a.id, b.id)),
    },
    devices: {
      devices: [...payloads.devices.devices].sort((a, b) => compare(a.id, b.id)),
    },
    bundles: {
      bundles: [...payloads.bundles.bundles]
        .map((bundle) => ({
          ...bundle,
          user_ids: [...bundle.user_ids].sort(compare),
          device_ids: [...bundle.device_ids].sort(compare),
        }))
        .sort(
          (a, b) =>
            compare(a.name.toLowerCase(), b.name.toLowerCase()) ||
            compare(a.name, b.name),
        ),
    },
    deployment: {
      deployments: [...payloads.deployment.deployments].sort(
        (a, b) =>
          compare(a.room_name.toLowerCase(), b.room_name.toLowerCase()) ||
          a.coordinate_y - b.coordinate_y ||
          a.coordinate_x - b.coordinate_x ||
          compare(a.name, b.name) ||
          compare(a.bundle_name, b.bundle_name),
      ),
    },
  };
}

export function validatePayloads(input) {
  exactKeys(input, ["users", "devices", "bundles", "deployment"], "Backup payloads");
  exactKeys(input.users, ["users"], "users.json");
  exactKeys(input.devices, ["devices"], "devices.json");
  exactKeys(input.bundles, ["bundles"], "bundles.json");
  exactKeys(input.deployment, ["deployments"], "deployment.json");

  if (!Array.isArray(input.users.users) || !input.users.users.length)
    throw new Error("users.json requires a nonempty users array.");
  if (!Array.isArray(input.devices.devices))
    throw new Error("devices.json requires a devices array.");
  if (!Array.isArray(input.bundles.bundles))
    throw new Error("bundles.json requires a bundles array.");
  if (!Array.isArray(input.deployment.deployments))
    throw new Error("deployment.json requires a deployments array.");

  for (const [index, user] of input.users.users.entries()) {
    exactKeys(
      user,
      ["id", "name", "username", "password", "role", "status"],
      `User ${index + 1}`,
    );
    requiredText(user.id, `User ${index + 1} ID`);
    requiredText(user.name, `User ${user.id} name`);
    requiredText(user.username, `User ${user.id} username`, 64);
    if (!usernamePattern.test(user.username))
      throw new Error(`User ${user.id} has an invalid username.`);
    if (!roles.includes(user.role) || !statuses.includes(user.status))
      throw new Error(`User ${user.id} has an invalid role or status.`);
    if (user.password !== restorationPassword(user.role))
      throw new Error(`User ${user.id} does not use the required role password.`);
  }
  unique(input.users.users.map((user) => user.id), "user ID");
  unique(
    input.users.users.map((user) => user.username),
    "username",
    (value) => value.toLowerCase(),
  );
  if (
    !input.users.users.some(
      (user) =>
        user.status === "ACTIVE" && ["IT", "EXECUTIVE"].includes(user.role),
    )
  )
    throw new Error("The backup requires an active IT or Executive user.");

  for (const [index, device] of input.devices.devices.entries()) {
    exactKeys(
      device,
      ["id", "type", "brand", "model", "serial_no", "condition", "status"],
      `Device ${index + 1}`,
    );
    requiredText(device.id, `Device ${index + 1} ID`);
    nullableText(device.brand, `Device ${device.id} brand`, 100);
    nullableText(device.model, `Device ${device.id} model`);
    nullableText(device.serial_no, `Device ${device.id} serial number`);
    if (
      !deviceTypes.includes(device.type) ||
      !deviceConditions.includes(device.condition) ||
      !deviceStatuses.includes(device.status)
    )
      throw new Error(`Device ${device.id} has invalid enum values.`);
  }
  unique(input.devices.devices.map((device) => device.id), "device ID");
  unique(
    input.devices.devices
      .filter((device) => device.serial_no)
      .map((device) => device.serial_no),
    "device serial number",
    (value) => value.toLowerCase(),
  );

  const userIds = new Set(input.users.users.map((user) => user.id));
  const deviceIds = new Set(input.devices.devices.map((device) => device.id));
  const bundleNames = new Set();
  const claimedDevices = new Set();
  for (const [index, bundle] of input.bundles.bundles.entries()) {
    exactKeys(bundle, ["name", "user_ids", "device_ids"], `Bundle ${index + 1}`);
    requiredText(bundle.name, `Bundle ${index + 1} name`);
    if (!Array.isArray(bundle.user_ids) || !Array.isArray(bundle.device_ids))
      throw new Error(`Bundle ${bundle.name} requires assignment arrays.`);
    const normalizedName = bundle.name.toLowerCase();
    if (bundleNames.has(normalizedName))
      throw new Error(`Duplicate bundle name: ${bundle.name}.`);
    bundleNames.add(normalizedName);
    for (const [field, ids, known] of [
      ["user", bundle.user_ids, userIds],
      ["device", bundle.device_ids, deviceIds],
    ]) {
      ids.forEach((id) => requiredText(id, `${bundle.name} ${field} ID`));
      unique(ids, `${field} assignment in ${bundle.name}`);
      for (const id of ids)
        if (!known.has(id))
          throw new Error(`${bundle.name} references missing ${field} ${id}.`);
    }
    for (const id of bundle.device_ids) {
      if (claimedDevices.has(id))
        throw new Error(`Device ${id} is assigned to more than one bundle.`);
      claimedDevices.add(id);
    }
  }

  const cells = new Set();
  const placedBundles = new Set();
  for (const [index, deployment] of input.deployment.deployments.entries()) {
    exactKeys(
      deployment,
      [
        "room_name",
        "bundle_name",
        "name",
        "coordinate_x",
        "coordinate_y",
        "type",
      ],
      `Deployment ${index + 1}`,
    );
    for (const field of ["room_name", "bundle_name", "name"])
      requiredText(deployment[field], `Deployment ${index + 1} ${field}`);
    if (!deploymentTypes.includes(deployment.type))
      throw new Error(`Deployment ${index + 1} has an invalid type.`);
    for (const field of ["coordinate_x", "coordinate_y"])
      if (
        !Number.isInteger(deployment[field]) ||
        deployment[field] < -2147483648 ||
        deployment[field] > 2147483647
      )
        throw new Error(`Deployment ${index + 1} has an invalid ${field}.`);
    if (!bundleNames.has(deployment.bundle_name.toLowerCase()))
      throw new Error(
        `Deployment ${index + 1} references missing bundle ${deployment.bundle_name}.`,
      );
    const cell = JSON.stringify([
      deployment.room_name.toLowerCase(),
      deployment.coordinate_x,
      deployment.coordinate_y,
    ]);
    if (cells.has(cell)) throw new Error(`Duplicate deployment cell ${cell}.`);
    cells.add(cell);
    const bundle = deployment.bundle_name.toLowerCase();
    if (placedBundles.has(bundle))
      throw new Error(`Bundle ${deployment.bundle_name} is placed more than once.`);
    placedBundles.add(bundle);
  }

  return normalizePayloads(input);
}

export function validateManifest(manifest) {
  exactKeys(
    manifest,
    ["format", "version", "created_at", "source", "rooms", "files", "omitted"],
    "manifest.json",
  );
  if (manifest.format !== backupFormat || manifest.version !== backupVersion)
    throw new Error("Unsupported backup format or version.");
  if (
    typeof manifest.created_at !== "string" ||
    !Number.isFinite(Date.parse(manifest.created_at))
  )
    throw new Error("manifest.json has an invalid creation timestamp.");
  exactKeys(manifest.source, ["project_url", "migration"], "Manifest source");
  requiredText(manifest.source.project_url, "Manifest project URL", 2048);
  requiredText(manifest.source.migration, "Manifest migration", 32);
  if (!Array.isArray(manifest.rooms)) throw new Error("Manifest rooms must be an array.");
  for (const [index, room] of manifest.rooms.entries()) {
    exactKeys(room, ["id", "name"], `Manifest room ${index + 1}`);
    if (typeof room.id !== "string" || !uuidPattern.test(room.id))
      throw new Error(`Manifest room ${index + 1} has an invalid ID.`);
    requiredText(room.name, `Manifest room ${index + 1} name`);
  }
  unique(manifest.rooms.map((room) => room.id), "room ID");
  unique(
    manifest.rooms.map((room) => room.name),
    "room name",
    (value) => value.toLowerCase(),
  );
  exactKeys(manifest.files, payloadFiles, "Manifest files");
  for (const name of payloadFiles) {
    exactKeys(manifest.files[name], ["sha256", "records"], `Manifest ${name}`);
    if (!/^[0-9a-f]{64}$/.test(manifest.files[name].sha256))
      throw new Error(`Manifest ${name} has an invalid checksum.`);
    if (!Number.isInteger(manifest.files[name].records) || manifest.files[name].records < 0)
      throw new Error(`Manifest ${name} has an invalid record count.`);
  }
  exactKeys(
    manifest.omitted,
    [
      "system_logs",
      "active_device_borrows",
      "resolved_device_borrows",
      "profile_pictures",
      "file_records",
    ],
    "Manifest omitted counts",
  );
  for (const [name, value] of Object.entries(manifest.omitted))
    if (!Number.isInteger(value) || value < 0)
      throw new Error(`Manifest omitted count ${name} is invalid.`);
  return manifest;
}

export async function readBackupArchive(archive) {
  const path = resolve(archive);
  if (extname(path).toLowerCase() !== ".zip")
    throw new Error("Backup input must be a .zip file.");
  const metadata = await stat(path).catch(() => null);
  if (!metadata?.isFile()) throw new Error(`Backup ZIP is unavailable: ${path}`);
  if (metadata.size > maximumArchiveBytes)
    throw new Error("Backup ZIP exceeds the size limit.");

  const allowed = new Set(archiveFiles);
  const seen = new Set();
  let entries;
  try {
    entries = unzipSync(await readFile(path), {
      filter: (entry) => {
        if (!allowed.has(entry.name))
          throw new Error(`Backup ZIP contains unsupported entry ${entry.name}.`);
        if (seen.has(entry.name))
          throw new Error(`Backup ZIP contains duplicate entry ${entry.name}.`);
        if (entry.originalSize > maximumPayloadBytes)
          throw new Error(`Backup file ${entry.name} exceeds the size limit.`);
        seen.add(entry.name);
        return true;
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Backup ")) throw error;
    throw new Error("Backup ZIP is invalid or corrupted.");
  }
  if (seen.size !== allowed.size || archiveFiles.some((name) => !seen.has(name)))
    throw new Error("Backup ZIP contains missing files.");

  const decoder = new TextDecoder("utf-8", { fatal: true });
  const contents = {};
  for (const name of archiveFiles) {
    let text;
    try {
      text = decoder.decode(entries[name]);
    } catch {
      throw new Error(`Backup file ${name} is not valid UTF-8 text.`);
    }
    try {
      contents[name] = { text, value: JSON.parse(text.replace(/^\uFEFF/, "")) };
    } catch {
      throw new Error(`Backup file ${name} does not contain valid JSON.`);
    }
  }

  const manifest = validateManifest(contents["manifest.json"].value);
  for (const name of payloadFiles)
    if (sha256(contents[name].text) !== manifest.files[name].sha256)
      throw new Error(`Backup file ${name} failed checksum validation.`);

  const payloads = validatePayloads({
    users: contents["users.json"].value,
    devices: contents["devices.json"].value,
    bundles: contents["bundles.json"].value,
    deployment: contents["deployment.json"].value,
  });
  const counts = {
    "users.json": payloads.users.users.length,
    "devices.json": payloads.devices.devices.length,
    "bundles.json": payloads.bundles.bundles.length,
    "deployment.json": payloads.deployment.deployments.length,
  };
  for (const name of payloadFiles)
    if (manifest.files[name].records !== counts[name])
      throw new Error(`Backup file ${name} does not match its manifest count.`);

  const roomNames = new Set(manifest.rooms.map((room) => room.name.toLowerCase()));
  for (const deployment of payloads.deployment.deployments)
    if (!roomNames.has(deployment.room_name.toLowerCase()))
      throw new Error(`Deployment references missing manifest room ${deployment.room_name}.`);

  return { path, manifest, payloads };
}
