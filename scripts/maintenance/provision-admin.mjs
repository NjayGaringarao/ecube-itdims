// Provision the first local administrator when no backup exists.
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { roles, statuses } from "./lib/backup-contract.mjs";
import { getLocalSupabaseConfig, loadRootEnvironment } from "./lib/environment.mjs";
import {
  createMaintenanceClient,
  readAll,
  readAuthUsers,
} from "./lib/restore-client.mjs";

const args = process.argv.slice(2);
if (args.some((arg) => !arg.startsWith("--config=")))
  throw new Error("Use only --config=<private-admin-config.json>.");
if (args.length !== 1 || !args[0].slice("--config=".length))
  throw new Error("Specify one --config=<private-admin-config.json>.");

let input;
try {
  input = JSON.parse(await readFile(resolve(args[0].slice("--config=".length)), "utf8"));
} catch {
  throw new Error("Administrator config must exist and contain valid JSON.");
}
if (!input || typeof input !== "object" || Array.isArray(input))
  throw new Error("Administrator config must contain one object.");
if (Object.keys(input).some((key) => !["id", "name", "username", "password", "role", "status"].includes(key)))
  throw new Error("Administrator config contains unsupported fields.");
for (const field of ["id", "name", "username", "role", "status"])
  if (typeof input[field] !== "string" || !input[field].trim() || input[field] !== input[field].trim())
    throw new Error(`Administrator ${field} is invalid.`);
if (!roles.includes(input.role) || !statuses.includes(input.status))
  throw new Error("Administrator role or status is invalid.");
if (!["IT", "EXECUTIVE"].includes(input.role) || input.status !== "ACTIVE")
  throw new Error("The initial administrator must be an active IT or Executive user.");
if (!/^[a-z0-9]+(?:[._][a-z0-9]+)*$/.test(input.username) || input.username.length > 64)
  throw new Error("Administrator username is invalid.");
const password = Object.hasOwn(input, "password") ? input.password : "admin1.2";
if (typeof password !== "string" || password.length < 8 || !/\S/.test(password))
  throw new Error("Administrator password must contain at least eight characters.");

loadRootEnvironment();
const config = getLocalSupabaseConfig();
const client = createMaintenanceClient(config);
const [profiles, accounts] = await Promise.all([
  readAll(client, "user", "id"),
  readAuthUsers(client),
]);
if (profiles.length || accounts.length)
  throw new Error("Initial provisioning requires an empty public and Auth user set.");

const email = `${input.username}@gmail.com`;
const created = await client.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
});
let account = created.data.user ?? null;
if (created.error || !account) {
  const after = await readAuthUsers(client);
  account = after.find((candidate) => candidate.email?.toLowerCase() === email) ?? null;
  if (!account)
    throw new Error("Administrator Auth creation failed and no account was confirmed.");
}
const values = {
  id: input.id,
  name: input.name,
  username: input.username,
  role: input.role,
  status: input.status,
};
const saved = await client.rpc("provision_user", {
  p_auth: account.id,
  p_values: values,
  p_source: "initial-provisioning",
});
if (saved.error) {
  const check = await client
    .from("user")
    .select("id,auth_id")
    .eq("auth_id", account.id)
    .maybeSingle();
  if (!check.error && check.data?.id === input.id) {
    console.log(`Initial administrator created: ${input.id}`);
    process.exit(0);
  }
  if (!check.error && !check.data) {
    const cleanup = await client.auth.admin.deleteUser(account.id);
    if (cleanup.error)
      throw new Error("Profile provisioning failed; Auth cleanup needs review.");
  }
  throw new Error("Initial administrator profile provisioning failed.");
}
console.log(`Initial administrator created: ${input.id}`);
