// Run only on a trusted server/terminal. No credentials are stored in this file.
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";

// Resolve from the script so this also works outside the project directory.
// Existing terminal variables take precedence over values in these files.
for (const name of [".env.local", ".env"]) {
  const path = fileURLToPath(new URL(`../${name}`, import.meta.url));
  if (existsSync(path)) loadEnvFile(path);
}
const env = process.env;
const supabaseUrl = env.SUPABASE_URL || env.SUPABASE_PROJECT_URL || env.NEXT_PUBLIC_SUPABASE_URL;
if (!supabaseUrl)
  throw new Error("Missing SUPABASE_URL, SUPABASE_PROJECT_URL, or NEXT_PUBLIC_SUPABASE_URL");
const required = [
  "SUPABASE_SECRET_KEY",
  "BOOTSTRAP_USER_ID",
  "BOOTSTRAP_USERNAME",
  "BOOTSTRAP_PASSWORD",
  "BOOTSTRAP_NAME",
  "BOOTSTRAP_ROLE",
];
for (const name of required)
  if (!process.env[name]) throw new Error(`Missing ${name}`);

if (!["IT", "EXECUTIVE"].includes(env.BOOTSTRAP_ROLE))
  throw new Error("Bootstrap role must be IT or EXECUTIVE");
if (!/^[a-z0-9]+(?:[._][a-z0-9]+)*$/.test(env.BOOTSTRAP_USERNAME))
  throw new Error(
    "Use lowercase letters/digits separated by single dots or underscores",
  );
if (env.BOOTSTRAP_PASSWORD.length < 8 || !/\S/.test(env.BOOTSTRAP_PASSWORD))
  throw new Error(
    "Password must contain at least 8 characters and a non-whitespace character",
  );
for (const name of ["BOOTSTRAP_USER_ID", "BOOTSTRAP_NAME"])
  if (!env[name].trim() || env[name] !== env[name].trim())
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
  email: `${env.BOOTSTRAP_USERNAME}@gmail.com`,
  password: env.BOOTSTRAP_PASSWORD,
  email_confirm: true,
});
try {
  await request("/rest/v1/user", "POST", {
    id: env.BOOTSTRAP_USER_ID,
    auth_id: account.id,
    name: env.BOOTSTRAP_NAME,
    role: env.BOOTSTRAP_ROLE,
    status: "ACTIVE",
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
