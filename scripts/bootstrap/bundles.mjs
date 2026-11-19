// Run from the project root: node scripts/bootstrap/bundles.mjs [--validate-only]
// Requires migrations through 923. No administrator account is needed.
import { existsSync, readFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
if (args.some((arg) => arg !== "--validate-only" && !arg.startsWith("--config=")))
  throw new Error("Use --validate-only or --config=<path>.");
const customConfig = args.find((arg) => arg.startsWith("--config="));
const configPath = customConfig
  ? resolve(customConfig.slice("--config=".length))
  : fileURLToPath(new URL("./bundles.json", import.meta.url));

const readConfig = (path, label) => {
  try {
    return JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, ""));
  } catch {
    throw new Error(`${label} must exist and contain valid JSON.`);
  }
};

if (!existsSync(configPath))
  throw new Error("Copy scripts/bootstrap/bundles.example.json to scripts/bootstrap/bundles.json and fill in the assignments.");
const config = readConfig(configPath, "Bundle config");
if (!config || !Array.isArray(config.bundles) || !config.bundles.length)
  throw new Error("Bundle config requires a nonempty bundles array.");

const names = new Set();
const claims = new Map();
const bundles = config.bundles.map((bundle, index) => {
  if (!bundle || typeof bundle !== "object" || Array.isArray(bundle)
    || Object.keys(bundle).some((key) => !["name", "user_ids", "device_ids"].includes(key))
    || typeof bundle.name !== "string" || !bundle.name.trim() || bundle.name.trim().length > 120)
    throw new Error(`Bundle ${index + 1} requires name, user_ids, and device_ids only.`);
  const name = bundle.name.trim();
  if (names.has(name.toLowerCase())) throw new Error(`Duplicate bundle name: ${name}.`);
  names.add(name.toLowerCase());
  for (const field of ["user_ids", "device_ids"]) {
    const ids = bundle[field];
    if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string" || !id.trim() || id !== id.trim() || id.length > 120)
      || new Set(ids).size !== ids.length)
      throw new Error(`${name}: ${field} must contain unique, nonempty IDs.`);
  }
  for (const id of bundle.device_ids) {
    if (claims.has(id)) throw new Error(`${id}: assigned to both ${claims.get(id)} and ${name}. No writes attempted.`);
    claims.set(id, name);
  }
  return { name, user_ids: bundle.user_ids, device_ids: bundle.device_ids };
});

// Check local references when the corresponding private bootstrap inputs exist.
for (const [file, collection, field] of [["users.json", "users", "user_ids"], ["devices.json", "devices", "device_ids"]]) {
  const path = new URL(`./${file}`, import.meta.url);
  if (!existsSync(path)) continue;
  const records = readConfig(path, file)[collection];
  if (!Array.isArray(records)) throw new Error(`${file} requires a ${collection} array.`);
  const ids = new Set(records.map((record) => record.id));
  for (const bundle of bundles)
    for (const id of bundle[field])
      if (!ids.has(id)) throw new Error(`${bundle.name}: ${id} is not listed in ${file}.`);
}

if (args.includes("--validate-only")) {
  console.log(`Validated ${bundles.length} bundles and ${claims.size} device assignments. No database writes attempted.`);
  process.exit(0);
}

for (const file of [".env.local", ".env"]) {
  const path = fileURLToPath(new URL(`../../${file}`, import.meta.url));
  if (existsSync(path)) loadEnvFile(path);
}
const env = process.env;
const url = env.SUPABASE_URL || env.SUPABASE_PROJECT_URL || env.NEXT_PUBLIC_SUPABASE_URL;
if (!url || !env.SUPABASE_SECRET_KEY)
  throw new Error("Set the Supabase URL and SUPABASE_SECRET_KEY in .env.local.");
const client = createClient(url, env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Validate database references for the whole batch before attempting a write.
for (const [table, field] of [["user", "user_ids"], ["device", "device_ids"]]) {
  const ids = [...new Set(bundles.flatMap((bundle) => bundle[field]))];
  for (let index = 0; index < ids.length; index += 100) {
    const chunk = ids.slice(index, index + 100);
    const { data, error } = await client.from(table).select("id").in("id", chunk);
    if (error) throw new Error(`Unable to check ${table} references. No writes attempted.`);
    const found = new Set(data.map((item) => item.id));
    const missing = chunk.filter((id) => !found.has(id));
    if (missing.length)
      throw new Error(`Missing ${table} records: ${missing.join(", ")}. Bootstrap them first. No writes attempted.`);
  }
}

// The RPC checks existing names and all relationships atomically, including reruns.
let created = 0, skipped = 0, failed = 0;
for (const bundle of bundles) {
  try {
    const { data, error } = await client.rpc("bootstrap_bundle", { p_values: bundle });
    if (error) {
      const reason = error.code === "23505" ? "existing bundle differs"
        : error.code === "40001" ? "a selected device is unavailable or a user is missing"
          : "creation could not be confirmed; inspect the bundle before rerunning";
      console.error(`${bundle.name}: ${reason}. No overwrite attempted.`);
      failed++;
    } else if (data?.created === true) {
      created++;
      console.log(`${bundle.name}: created.`);
    } else if (data?.created === false) {
      skipped++;
      console.log(`${bundle.name}: matching existing bundle skipped.`);
    } else {
      failed++;
      console.error(`${bundle.name}: unexpected response; inspect before rerunning.`);
    }
  } catch {
    failed++;
    console.error(`${bundle.name}: result uncertain; inspect before rerunning.`);
  }
}
console.log(`Bundles: ${created} created, ${skipped} matching records skipped, ${failed} failed.`);
if (failed) process.exitCode = 1;
