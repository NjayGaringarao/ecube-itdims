// Run only on a trusted server/terminal.
// No credentials are stored in this file.
// Requires migration 807; profile creation is audited as bootstrap provisioning.

import { existsSync, readFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";

// Resolve from the script so this also works outside the project directory.
// Existing terminal variables take precedence over values in these files.
for (const name of [".env.local", ".env"]) {
  const path = fileURLToPath(new URL(`../${name}`, import.meta.url));
  if (existsSync(path)) loadEnvFile(path);
}
const env = process.env;
const supabaseUrl =
  env.SUPABASE_URL || env.SUPABASE_PROJECT_URL || env.NEXT_PUBLIC_SUPABASE_URL;
if (!supabaseUrl)
  throw new Error(
    "Missing SUPABASE_URL, SUPABASE_PROJECT_URL, or NEXT_PUBLIC_SUPABASE_URL",
  );
if (!env.SUPABASE_SECRET_KEY) throw new Error("Missing SUPABASE_SECRET_KEY");
const configPath = new URL("./admin.json", import.meta.url);
if (!existsSync(configPath))
  throw new Error(
    "Copy scripts/admin.example.json to scripts/admin.json and fill in the account details.",
  );
let config;
try {
  config = JSON.parse(readFileSync(configPath, "utf8"));
} catch {
  throw new Error("scripts/admin.json must contain valid JSON.");
}
if (
  !config ||
  typeof config !== "object" ||
  !["id", "name", "username", "password", "role"].every(
    (key) => typeof config[key] === "string",
  )
)
  throw new Error(
    "admin.json requires string id, name, username, password, and role fields.",
  );

if (!["IT", "EXECUTIVE"].includes(config.role))
  throw new Error("Bootstrap role must be IT or EXECUTIVE");
if (
  config.username.length > 64 ||
  !/^[a-z0-9]+(?:[._][a-z0-9]+)*$/.test(config.username)
)
  throw new Error(
    "Use lowercase letters/digits separated by single dots or underscores",
  );
if (config.password.length < 8 || !/\S/.test(config.password))
  throw new Error(
    "Password must contain at least 8 characters and a non-whitespace character",
  );
for (const name of ["id", "name"])
  if (
    !config[name].trim() ||
    config[name] !== config[name].trim() ||
    config[name].length > 120
  )
    throw new Error(`${name} must be nonempty and trimmed`);
const base = supabaseUrl.replace(/\/$/, "");
const headers = {
  apikey: env.SUPABASE_SECRET_KEY,
  "Content-Type": "application/json",
};
// Legacy service-role JWTs need Authorization; modern secret keys use apikey.
if (env.SUPABASE_SECRET_KEY.startsWith("eyJ"))
  headers.Authorization = `Bearer ${env.SUPABASE_SECRET_KEY}`;
async function request(path, method, body) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok)
    throw new Error(`${method} ${path} failed (${response.status})`);
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}
const account = await request("/auth/v1/admin/users", "POST", {
  email: `${config.username}@gmail.com`,
  password: config.password,
  email_confirm: true,
});
try {
  await request("/rest/v1/rpc/create_bootstrap_profile", "POST", {
    p_auth: account.id,
    p_values: {
      id: config.id,
      name: config.name,
      username: config.username,
      role: config.role,
    },
  });
} catch (error) {
  try {
    await request(`/auth/v1/admin/users/${account.id}`, "DELETE");
  } catch {
    throw new Error(
      `Profile creation failed and Auth cleanup failed; manually review Auth account ${account.id}`,
      { cause: error },
    );
  }
  throw error;
}
console.log("Administrator account created.");
