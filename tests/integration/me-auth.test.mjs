import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

test(
  "local Auth supports confirmed username changes, session refresh, and self password updates",
  { skip: process.env.BP07_LOCAL_AUTH !== "1" },
  async () => {
    for (const name of [".env.local", ".env"]) {
      const path = fileURLToPath(new URL(`../../${name}`, import.meta.url));
      if (existsSync(path)) loadEnvFile(path);
    }
    const env = process.env;
    const url =
      env.SUPABASE_URL ||
      env.SUPABASE_PROJECT_URL ||
      env.NEXT_PUBLIC_SUPABASE_URL;
    if (!url || !["localhost", "127.0.0.1"].includes(new URL(url).hostname))
      throw new Error("Auth fixtures require verified local Supabase.");
    const key =
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_PUBLISHABLE_KEY;
    if (!env.SUPABASE_SECRET_KEY || !key)
      throw new Error("Local Supabase keys are required.");
    const options = {
      auth: { persistSession: false, autoRefreshToken: false },
    };
    const admin = createClient(url, env.SUPABASE_SECRET_KEY, options);
    const client = createClient(url, key, options);
    const initialEmail = `${randomUUID().replaceAll("-", "")}@gmail.com`;
    const changedEmail = `${randomUUID().replaceAll("-", "")}@gmail.com`;
    const firstPassword = `Aa_12345!${randomUUID()}`;
    const newPassword = `Bb_12345!${randomUUID()}`;
    const created = await admin.auth.admin.createUser({
      email: initialEmail,
      password: firstPassword,
      email_confirm: true,
    });
    assert.ok(created.data.user?.id, "Fixture account creation failed");
    const id = created.data.user.id;
    try {
      assert.equal(
        !!(
          await client.auth.signInWithPassword({
            email: initialEmail,
            password: firstPassword,
          })
        ).error,
        false,
        "Initial login failed",
      );
      assert.equal(
        !!(
          await admin.auth.admin.updateUserById(id, {
            email: changedEmail,
            email_confirm: true,
          })
        ).error,
        false,
        "Confirmed username change failed",
      );
      assert.equal(
        !!(await client.auth.refreshSession()).error,
        false,
        "Session refresh failed",
      );
      assert.equal(
        (await client.auth.getUser()).data.user?.email,
        changedEmail,
      );
      assert.equal(
        !!(await client.auth.updateUser({ password: newPassword })).error,
        false,
        "Authenticated password update failed",
      );
      const verifier = createClient(url, key, options);
      assert.equal(
        !!(
          await verifier.auth.signInWithPassword({
            email: changedEmail,
            password: newPassword,
          })
        ).error,
        false,
        "Updated credentials cannot sign in",
      );
      await verifier.auth.signOut();
      assert.equal(
        !!(
          await verifier.auth.signInWithPassword({
            email: initialEmail,
            password: firstPassword,
          })
        ).error,
        true,
        "Old credentials still sign in",
      );
      await client.auth.signOut();
    } finally {
      assert.equal(
        !!(await admin.auth.admin.deleteUser(id)).error,
        false,
        "Fixture Auth cleanup failed",
      );
    }
  },
);
