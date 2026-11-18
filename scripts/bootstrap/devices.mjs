// Run from the project root: node scripts/bootstrap/devices.mjs
// Requires migrations through 914. Never overwrites existing inventory.
import { existsSync, readFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

for (const name of [".env.local", ".env"]) {
  const path = fileURLToPath(new URL(`../../${name}`, import.meta.url));
  if (existsSync(path)) loadEnvFile(path);
}

const configPath = new URL("./devices.json", import.meta.url);

if (!existsSync(configPath))
  throw new Error(
    "Copy scripts/bootstrap/devices.example.json to scripts/bootstrap/devices.json and fill in the inventory.",
  );

let config;

try {
  config = JSON.parse(readFileSync(configPath, "utf8"));
} catch {
  throw new Error("scripts/bootstrap/devices.json must contain valid JSON.");
}

if (!config || !Array.isArray(config.devices) || !config.devices.length)
  throw new Error("devices.json requires a nonempty devices array.");

const types = [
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

const conditions = ["NEW", "GOOD", "FAIR", "POOR"];

const statuses = ["INVENTORY", "FOR_DISPOSAL", "DISPOSED"];

const fields = [
  "id",
  "type",
  "brand",
  "model",
  "serial_no",
  "condition",
  "status",
];

const ids = new Set();

const serials = new Set();
// Missing optional details are stored as null, never fabricated values.
const devices = config.devices.map((device) => {
  if (!device || typeof device !== "object" || Array.isArray(device))
    throw new Error("Each device must be an object.");
  return {
    ...device,
    brand: typeof device.brand === "string" ? device.brand.trim() || null : device.brand ?? null,
    model: typeof device.model === "string" ? device.model.trim() || null : device.model ?? null,
    serial_no: typeof device.serial_no === "string" ? device.serial_no.trim() || null : device.serial_no ?? null,
  };
});
// Validate the entire input before attempting any writes.
for (const [index, device] of devices.entries()) {
  if (
    !device ||
    typeof device !== "object" ||
    Array.isArray(device) ||
    Object.keys(device).some((key) => !fields.includes(key)) ||
    fields.some((key) => typeof device[key] !== "string" && !(["brand", "model", "serial_no"].includes(key) && device[key] === null))
  )
    throw new Error(
      `Device ${index + 1} requires only these string fields: ${fields.join(", ")}.`,
    );

  for (const field of fields) {
    const value = device[field];
    if (value === null && ["brand", "model", "serial_no"].includes(field)) continue;
    const max = field === "brand" ? 100 : 120;
    const optional = ["brand", "model", "serial_no"].includes(field);
    if ((!optional && !value.trim()) || value !== value.trim() || value.length > max)
      throw new Error(`Invalid ${field} in device ${index + 1}.`);
  }

  if (
    !types.includes(device.type) ||
    !conditions.includes(device.condition) ||
    !statuses.includes(device.status)
  )
    throw new Error(
      `Invalid type, condition, or status in device ${index + 1}.`,
    );

  if (ids.has(device.id) || (device.serial_no && serials.has(device.serial_no.toLowerCase())))
    throw new Error(`Duplicate ID or serial in device ${index + 1}.`);

  ids.add(device.id);

  if (device.serial_no) serials.add(device.serial_no.toLowerCase());
}

if (process.argv.includes("--validate-only")) {
  console.log(`Validated ${devices.length} devices. No database writes attempted.`);
  process.exit(0);
}

const env = process.env;

const url =
  env.SUPABASE_URL || env.SUPABASE_PROJECT_URL || env.NEXT_PUBLIC_SUPABASE_URL;

if (!url || !env.SUPABASE_SECRET_KEY)
  throw new Error(
    "Set the Supabase URL and SUPABASE_SECRET_KEY in .env.local.",
  );

const client = createClient(url, env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

let created = 0,
  skipped = 0,
  failed = 0;

for (const device of devices) {
  const { data, error } = await client
    .from("device")
    .select(fields.join(","))
    .eq("id", device.id)
    .maybeSingle();

  if (error) {
    console.error(
      `${device.id}: unable to check existing inventory; no write attempted.`,
    );
    failed++;
    continue;
  }

  if (data) {
    if (fields.every((field) => data[field] === device[field])) {
      console.log(`${device.id}: matching existing device skipped.`);
      skipped++;
    } else {
      console.error(
        `${device.id}: existing inventory differs; no changes made.`,
      );
      failed++;
    }
    continue;
  }

  const saved = await client.rpc("bootstrap_device", { p_values: device });

  if (saved.error) {
    // Reconcile a lost response or competing insert without retrying the write.
    const check = await client
      .from("device")
      .select(fields.join(","))
      .eq("id", device.id)
      .maybeSingle();

    if (
      !check.error &&
      check.data &&
      fields.every((field) => check.data[field] === device[field])
    ) {
      console.log(`${device.id}: matching saved device confirmed.`);
      skipped++;
    } else {
      console.error(
        `${device.id}: ${saved.error.code === "23505" ? "ID or serial already exists." : "creation could not be confirmed; review inventory before rerunning."}`,
      );
      failed++;
    }
  } else {
    console.log(`${device.id}: created.`);
    created++;
  }
}

console.log(
  `Devices: ${created} created, ${skipped} matching records skipped, ${failed} failed.`,
);

if (failed) process.exitCode = 1;
