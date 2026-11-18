// Insert placements from deployment.json. This script never exports database records.
// Requires migrations through 924. No administrator account is needed.
import { existsSync, readFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
if (
  args.some((arg) => arg !== "--validate-only" && !arg.startsWith("--config="))
)
  throw new Error("Use --validate-only or --config=<path>.");

const customConfig = args.find((arg) => arg.startsWith("--config="));

const configPath = customConfig
  ? resolve(customConfig.slice("--config=".length))
  : fileURLToPath(new URL("./deployment.json", import.meta.url));

if (!existsSync(configPath))
  throw new Error(
    "Copy scripts/bootstrap/deployment.example.json to scripts/bootstrap/deployment.json and fill in the placements.",
  );

let config;

try {
  config = JSON.parse(readFileSync(configPath, "utf8").replace(/^\uFEFF/, ""));
} catch {
  throw new Error("Deployment config must contain valid JSON.");
}

if (!config || !Array.isArray(config.deployments) || !config.deployments.length)
  throw new Error("Deployment config requires a nonempty deployments array.");

const fields = [
  "room_name",
  "bundle_name",
  "name",
  "coordinate_x",
  "coordinate_y",
  "type",
];

const cells = new Set();
const bundles = new Set();
const deployments = config.deployments.map((deployment, index) => {
  if (
    !deployment ||
    typeof deployment !== "object" ||
    Array.isArray(deployment) ||
    Object.keys(deployment).some((key) => !fields.includes(key))
  ) {
    throw new Error(`Deployment ${index + 1} contains invalid fields.`);
  }

  for (const field of ["room_name", "bundle_name", "name", "type"])
    if (
      typeof deployment[field] !== "string" ||
      !deployment[field].trim() ||
      deployment[field].trim().length > 120
    ) {
      throw new Error(`Deployment ${index + 1} requires a valid ${field}.`);
    }

  for (const field of ["coordinate_x", "coordinate_y"])
    if (
      !Number.isInteger(deployment[field]) ||
      deployment[field] < -2147483648 ||
      deployment[field] > 2147483647
    ) {
      throw new Error(
        `Deployment ${index + 1}: ${field} must be a signed 32-bit integer.`,
      );
    }

  if (!["WORKSTATION", "NETWORK"].includes(deployment.type))
    throw new Error(`Deployment ${index + 1} has an invalid type.`);

  const value = {
    room_name: deployment.room_name.trim(),
    bundle_name: deployment.bundle_name.trim(),
    name: deployment.name.trim(),
    coordinate_x: deployment.coordinate_x,
    coordinate_y: deployment.coordinate_y,
    type: deployment.type,
  };

  const cell = JSON.stringify([
    value.room_name.toLowerCase(),
    value.coordinate_x,
    value.coordinate_y,
  ]);

  if (cells.has(cell))
    throw new Error(
      `Duplicate cell in ${value.room_name}: ${value.coordinate_x}, ${value.coordinate_y}. No writes attempted.`,
    );

  if (bundles.has(value.bundle_name.toLowerCase()))
    throw new Error(
      `Repeated bundle assignment: ${value.bundle_name}. No writes attempted.`,
    );

  cells.add(cell);
  bundles.add(value.bundle_name.toLowerCase());

  return value;
});

if (args.includes("--validate-only")) {
  console.log(
    `Validated ${deployments.length} deployments. No database writes attempted.`,
  );
  process.exit(0);
}

for (const file of [".env.local", ".env"]) {
  const path = fileURLToPath(new URL(`../../${file}`, import.meta.url));
  if (existsSync(path)) loadEnvFile(path);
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

// Resolve reference names before the first write. No placement data is read or exported.
for (const [table, field] of [
  ["room", "room_name"],
  ["bundle", "bundle_name"],
]) {
  const wanted = new Set(
    deployments.map((deployment) => deployment[field].toLowerCase()),
  );

  for (let offset = 0; ; offset += 100) {
    const { data, error } = await client
      .from(table)
      .select("id,name")
      .order("id")
      .range(offset, offset + 99);

    if (error)
      throw new Error(
        `Unable to resolve ${table} references. No writes attempted.`,
      );

    for (const row of data) wanted.delete(row.name.toLowerCase());
    if (!wanted.size || data.length < 100) break;
  }

  if (wanted.size)
    throw new Error(
      `Missing ${table} names: ${[...wanted].join(", ")}. Provision them first. No writes attempted.`,
    );
}

let created = 0,
  skipped = 0,
  failed = 0;

for (const deployment of deployments) {
  try {
    const { data, error } = await client.rpc("bootstrap_deployment", {
      p_values: deployment,
    });

    if (error) {
      const reason =
        error.code === "23505"
          ? "cell is already occupied"
          : error.code === "40001"
            ? "bundle already has a different placement"
            : error.code === "23503"
              ? "room or bundle no longer exists"
              : "creation could not be confirmed; inspect the map before rerunning";
      console.error(
        `${deployment.bundle_name}: ${reason}. No overwrite attempted.`,
      );
      failed++;
    } else if (data?.created === true) {
      created++;
      console.log(`${deployment.bundle_name}: deployed.`);
    } else if (data?.created === false) {
      skipped++;
      console.log(`${deployment.bundle_name}: matching placement skipped.`);
    } else {
      failed++;
      console.error(
        `${deployment.bundle_name}: unexpected response; inspect before rerunning.`,
      );
    }
  } catch {
    failed++;
    console.error(
      `${deployment.bundle_name}: result uncertain; inspect before rerunning.`,
    );
  }
}

console.log(
  `Deployments: ${created} created, ${skipped} matching placements skipped, ${failed} failed.`,
);

if (failed) process.exitCode = 1;
