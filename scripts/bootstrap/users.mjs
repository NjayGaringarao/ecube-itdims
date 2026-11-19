// Run from the project root: node scripts/bootstrap/users.mjs
// Requires migrations through 900. Uses only the server-side service key.

import { existsSync, readFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

for (const name of [".env.local", ".env"]) {
  const path = fileURLToPath(new URL(`../../${name}`, import.meta.url));
  if (existsSync(path)) loadEnvFile(path);
}

const configPath = new URL("./users.json", import.meta.url);

if (!existsSync(configPath))
  throw new Error(
    "Copy scripts/bootstrap/users.example.json to scripts/bootstrap/users.json and fill in the account details.",
  );

let config;

try {
  config = JSON.parse(readFileSync(configPath, "utf8"));
} catch {
  throw new Error("scripts/bootstrap/users.json must contain valid JSON.");
}

if (!config || !Array.isArray(config.users) || !config.users.length)
  throw new Error("users.json requires a nonempty users array.");

const { users } = config;

const env = process.env;

const url =
  env.SUPABASE_URL || env.SUPABASE_PROJECT_URL || env.NEXT_PUBLIC_SUPABASE_URL;

if (!url || !env.SUPABASE_SECRET_KEY)
  throw new Error(
    "Set the Supabase URL and SUPABASE_SECRET_KEY in .env.local.",
  );

const ids = new Set(),
  usernames = new Set();

for (const user of users) {
  if (
    !user ||
    !["id", "name", "username", "password", "role", "status"].every(
      (key) => typeof user[key] === "string",
    )
  ) {
    throw new Error(
      "Each user needs string id, name, username, password, role and status fields.",
    );
  }

  for (const key of ["id", "name"])
    if (
      !user[key].trim() ||
      user[key] !== user[key].trim() ||
      user[key].length > 120
    ) {
      throw new Error(`Invalid ${key} for a user in users.json.`);
    }

  if (user.password.length < 8 || !/\S/.test(user.password)) {
    throw new Error(
      `Set a valid password of at least 8 characters for ${user.id}.`,
    );
  }

  if (
    user.username.length > 64 ||
    !/^[a-z0-9]+(?:[._][a-z0-9]+)*$/.test(user.username)
  ) {
    throw new Error(`Invalid username for ${user.id}`);
  }
  if (
    !["IT", "EXECUTIVE", "TL", "AGENT"].includes(user.role) ||
    !["ACTIVE", "INACTIVE"].includes(user.status)
  ) {
    throw new Error(`Invalid role/status for ${user.id}`);
  }

  if (ids.has(user.id) || usernames.has(user.username)) {
    throw new Error("Duplicate ID or username in users.json.");
  }

  ids.add(user.id);
  usernames.add(user.username);
}
const admin = createClient(url, env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

for (const user of users) {
  const email = `${user.username}@gmail.com`;
  const existing = await admin
    .from("user")
    .select("auth_id")
    .eq("id", user.id)
    .maybeSingle();
  if (existing.error)
    throw new Error(
      `Cannot check existing profile ${user.id}. No account was created for this record.`,
    );
  if (existing.data) {
    const account = await admin.auth.admin.getUserById(existing.data.auth_id);
    if (account.error || account.data.user?.email?.toLowerCase() !== email)
      throw new Error(
        `User ID ${user.id} already belongs to a different or unavailable Auth account. Review it before continuing.`,
      );
    console.log(`Already exists: ${user.id}`);
    continue; // Insert only; never overwrite existing accounts or reset their passwords.
  }
  const created = await admin.auth.admin.createUser({
    email,
    password: user.password,
    email_confirm: true,
  });
  if (created.error || !created.data.user)
    throw new Error(
      `Auth creation failed for ${user.id}. The username may exist, or the result may be uncertain. Review Auth before retrying; existing accounts are never adopted automatically.`,
    );
  const authId = created.data.user.id;
  const values = {
    id: user.id,
    name: user.name,
    username: user.username,
    role: user.role,
    status: user.status,
  };
  const saved = await admin.rpc("bootrap_user", {
    p_auth: authId,
    p_values: values,
  });
  if (saved.error) {
    // Reconcile ambiguous responses before cleanup; preserve committed profiles.
    const check = await admin
      .from("user")
      .select("id")
      .eq("auth_id", authId)
      .maybeSingle();
    if (check.error)
      throw new Error(
        `Could not confirm profile creation for ${user.id}. Review the account before retrying; no cleanup was attempted.`,
      );
    if (!check.data) {
      const cleanup = await admin.auth.admin.deleteUser(authId);
      throw new Error(
        cleanup.error
          ? `Profile failed for ${user.id}; Auth cleanup needs review.`
          : `Profile failed for ${user.id}; the newly created orphaned Auth account was removed. Verify migration 900 is applied.`,
      );
    }
    if (check.data.id !== user.id)
      throw new Error(
        `Auth account is linked to a different profile; review ${user.id}.`,
      );
  }
  console.log(`Created: ${user.id}`);
}
// Each account is independent; reruns skip matching existing profiles.
