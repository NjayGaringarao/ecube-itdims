import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { chromium, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

test(
  "Me preserves a failed picture upload draft and persists a successful browser retry",
  { skip: process.env.BP07_BROWSER !== "1", timeout: 120000 },
  async () => {
    for (const name of [".env.local", ".env"]) {
      const path = fileURLToPath(new URL(`../../${name}`, import.meta.url));
      if (existsSync(path)) loadEnvFile(path);
    }
    const env = process.env;
    const url = env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_PROJECT_URL;
    if (!url || !["localhost", "127.0.0.1"].includes(new URL(url).hostname))
      throw new Error("Browser fixtures require verified local Supabase.");
    const appUrl = env.BP07_APP_URL || "http://localhost:3000";
    if (!["localhost", "127.0.0.1"].includes(new URL(appUrl).hostname))
      throw new Error("Browser fixtures require a local app server.");
    if (!env.SUPABASE_SECRET_KEY)
      throw new Error("A local secret key is required.");
    const admin = createClient(url, env.SUPABASE_SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const suffix = randomUUID().replaceAll("-", "");
    const id = `__me_picture_${suffix}`;
    const username = `picture${suffix}`;
    const password = `Aa_12345!${randomUUID()}`;
    const created = await admin.auth.admin.createUser({
      email: `${username}@gmail.com`,
      password,
      email_confirm: true,
    });
    assert.ok(created.data.user?.id, "Fixture account creation failed");
    const authId = created.data.user.id;
    const sql = (query) => {
      const result = spawnSync(
        "docker",
        [
          "exec",
          "-i",
          "supabase_db_ecube-itdims",
          "psql",
          "-U",
          "supabase_admin",
          "-d",
          "postgres",
          "-v",
          "ON_ERROR_STOP=1",
          "-Atq",
        ],
        { input: query, encoding: "utf8" },
      );
      assert.equal(result.status, 0, "Fixture database operation failed");
      return result.stdout.trim();
    };
    let browser;
    try {
      const provisioned = await admin.rpc("bootrap_user", {
        p_auth: authId,
        p_values: {
          id,
          username,
          name: "Me picture fixture",
          role: "AGENT",
          status: "ACTIVE",
        },
      });
      assert.equal(
        !!provisioned.error,
        false,
        "Fixture profile creation failed",
      );
      browser = await chromium.launch({
        channel: env.PLAYWRIGHT_CHANNEL || "chrome",
        headless: true,
      });
      const context = await browser.newContext({
        viewport: { width: 1280, height: 900 },
      });
      const page = await context.newPage();
      await page.goto(appUrl);
      await page
        .getByRole("textbox", { name: "Username", exact: true })
        .fill(username);
      await page.getByLabel("Password", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Sign In", exact: true }).click();
      await page.waitForURL("**/dashboard");
      await page.goto(`${appUrl}/me`);
      await expect(page.locator("#me-name")).toBeEnabled({ timeout: 30000 });
      await page.locator("#me-name").fill("Me picture fixture saved");
      const image = await sharp({
        create: { width: 12, height: 12, channels: 3, background: "#4e8588" },
      })
        .png()
        .toBuffer();
      await page.getByLabel("Choose picture", { exact: true }).setInputFiles({
        name: "picture-fixture.png",
        mimeType: "image/png",
        buffer: image,
      });
      const form = page.getByRole("form", { name: "Profile", exact: true });
      const save = form.getByRole("button", { name: "Save", exact: true });
      const uploads = "**/storage/v1/object/upload/sign/**";
      await context.route(uploads, (route) => route.abort());
      await save.click();
      await expect(
        page.getByText("File upload failed. Your saved record is unchanged.", {
          exact: true,
        }),
      ).toBeVisible({ timeout: 30000 });
      await expect(save).toBeEnabled();
      await expect(page.locator("#me-name")).toHaveValue(
        "Me picture fixture saved",
      );
      const unchanged = await admin
        .from("user")
        .select("name,picture_file_id")
        .eq("id", id)
        .single();
      assert.equal(unchanged.data?.name, "Me picture fixture");
      assert.equal(unchanged.data?.picture_file_id, null);
      await context.unroute(uploads);
      await save.click();
      await expect(
        page.getByText("Profile saved.", { exact: true }),
      ).toBeVisible({ timeout: 30000 });
      const saved = await admin
        .from("user")
        .select("name,picture_file_id")
        .eq("id", id)
        .single();
      assert.equal(saved.data?.name, "Me picture fixture saved");
      assert.ok(saved.data?.picture_file_id, "Uploaded picture was not linked");
      await page.reload();
      await expect(page.locator("#me-name")).toBeEnabled({ timeout: 30000 });
      await expect(page.locator("#me-name")).toHaveValue(
        "Me picture fixture saved",
      );
      const picture = page.getByRole("img", {
        name: "picture-fixture.png",
        exact: true,
      });
      await expect(picture).toBeVisible();
      assert.equal(
        (await picture.getAttribute("src")).includes(
          "/storage/v1/object/sign/",
        ),
        true,
        "Reloaded picture did not use its stored object",
      );
    } finally {
      await browser?.close();
      // Only this test's random profile, Auth folder, and lifecycle records are eligible.
      const tasks = JSON.parse(
        sql(
          `select coalesce(jsonb_agg(jsonb_build_object('bucket',bucket,'path',path)),'[]') from private.file_lifecycle where owner_id='${id}';`,
        ),
      );
      for (const task of tasks) {
        assert.equal(task.bucket, "profile-pictures");
        assert.equal(task.path.startsWith(`${authId}/`), true);
        const removed = await admin.storage
          .from(task.bucket)
          .remove([task.path]);
        assert.equal(!!removed.error, false, "Picture fixture cleanup failed");
      }
      sql(
        `begin; delete from public."user" where id='${id}' and auth_id='${authId}'; delete from public.file where id in (select file_id from private.file_lifecycle where owner_id='${id}'); delete from private.file_lifecycle where owner_id='${id}'; commit;`,
      );
      const deleted = await admin.auth.admin.deleteUser(authId);
      assert.equal(!!deleted.error, false, "Auth fixture cleanup failed");
    }
  },
);
