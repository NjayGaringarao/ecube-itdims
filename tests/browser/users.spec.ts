import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";

const status = JSON.parse(
  execFileSync(
    process.execPath,
    ["node_modules/supabase/dist/supabase.js", "status", "--output", "json"],
    { encoding: "utf8" },
  ),
);
const admin = createClient(status.API_URL, status.SECRET_KEY, {
  auth: { persistSession: false },
});
const suffix = randomUUID().replaceAll("-", "");
const manager = `manager_${suffix}`;
const username = `created_${suffix}`;
const id = `USERS-TEST-${suffix}`;
const managerId = `MANAGER-TEST-${suffix}`;
const password = `A1!${randomUUID()}`;
let managerAuth: string;
let takenAuth: string;
test.beforeAll(async () => {
  const { data, error } = await admin.auth.admin.createUser({
    email: `${manager}@gmail.com`,
    password,
    email_confirm: true,
  });
  if (error || !data.user) throw error ?? new Error("No Auth account");
  managerAuth = data.user.id;
  await admin
    .from("user")
    .insert({
      id: managerId,
      auth_id: managerAuth,
      name: "Users test manager",
      role: "IT",
    })
    .throwOnError();
  const taken = await admin.auth.admin.createUser({
    email: `taken_${suffix}@gmail.com`,
    password,
    email_confirm: true,
  });
  if (taken.error || !taken.data.user)
    throw taken.error ?? new Error("No reserved account");
  takenAuth = taken.data.user.id;
});
test.afterAll(async () => {
  const target = await admin
    .from("user")
    .select("auth_id")
    .eq("id", id)
    .maybeSingle();
  if (target.data) {
    await admin.from("user").delete().eq("id", id);
    await admin.auth.admin.deleteUser(target.data.auth_id);
  }
  await admin.from("user").delete().eq("id", managerId);
  if (managerAuth) await admin.auth.admin.deleteUser(managerAuth);
  if (takenAuth) await admin.auth.admin.deleteUser(takenAuth);
});

test("create, search, edit credentials, disable and reactivate a persisted user", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Username", { exact: true }).fill(manager);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL("/dashboard");
  await page.goto("/users");
  await page.getByRole("button", { name: "Create user", exact: true }).click();
  await page.getByLabel("User ID", { exact: true }).fill(id);
  await page
    .getByLabel("Full name", { exact: true })
    .fill("Backend test person");
  await page.getByLabel("Username", { exact: true }).fill(username);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Repeat password", { exact: true }).fill("Mismatch123");
  await page
    .locator("form:visible")
    .getByRole("button", { name: "Create user", exact: true })
    .click();
  await expect(
    page.getByText("Both passwords must match.", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Repeat password", { exact: true }).fill(password);
  const viewport = page.viewportSize()!;
  await page.setViewportSize({
    width: viewport.width > 900 ? 760 : 1280,
    height: 900,
  });
  await expect(page.getByLabel("Full name", { exact: true })).toHaveValue(
    "Backend test person",
  );
  await page.setViewportSize(viewport);
  await page
    .locator("form:visible")
    .getByRole("button", { name: "Create user", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Edit user", exact: true }),
  ).toBeVisible();
  const created = await admin
    .from("user")
    .select("auth_id")
    .eq("id", id)
    .single();
  expect(created.error).toBeNull();
  const login = createClient(status.API_URL, status.PUBLISHABLE_KEY, {
    auth: { persistSession: false },
  });
  expect(
    (
      await login.auth.signInWithPassword({
        email: `${username}@gmail.com`,
        password,
      })
    ).error,
  ).toBeNull();
  await login.auth.signOut();
  await page.reload();
  await page.getByLabel("Search users", { exact: true }).fill(username);
  await page
    .getByRole("button")
    .filter({ hasText: "Backend test person" })
    .click();
  await page.getByRole("button", { name: "Edit user", exact: true }).click();
  await expect(page.getByLabel("User ID", { exact: true })).toBeDisabled();
  await page
    .getByLabel("Full name", { exact: true })
    .fill("Partially saved person");
  await page.getByLabel("Username", { exact: true }).fill(`taken_${suffix}`);
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.getByText(/Profile changes were saved, but the credential update/),
  ).toBeVisible();
  const partial = await admin.from("user").select("name").eq("id", id).single();
  expect(partial.data?.name).toBe("Partially saved person");
  await page
    .getByLabel("Full name", { exact: true })
    .fill("Updated backend person");
  await page.getByLabel("Role", { exact: true }).selectOption("TL");
  await page.getByLabel("Username", { exact: true }).fill(`${username}_new`);
  await page
    .getByLabel("Update password", { exact: true })
    .fill(`${password}new`);
  await page
    .getByLabel("Repeat password", { exact: true })
    .fill(`${password}new`);
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Disable user", exact: true }),
  ).toBeVisible();
  expect(
    (
      await login.auth.signInWithPassword({
        email: `${username}_new@gmail.com`,
        password: `${password}new`,
      })
    ).error,
  ).toBeNull();
  await login.auth.signOut();
  await page.getByRole("button", { name: "Disable user", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Activate user", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Activate user", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Disable user", exact: true }),
  ).toBeVisible();
  const savedRole = await admin
    .from("user")
    .select("role")
    .eq("id", id)
    .single();
  expect(savedRole.data?.role).toBe("TL");
  expect(
    (
      await login.auth.signInWithPassword({
        email: `${username}_new@gmail.com`,
        password: `${password}new`,
      })
    ).error,
  ).toBeNull();
  await login.auth.signOut();
  const logs = await admin
    .from("system_log")
    .select("type,metadata")
    .contains("metadata", { user_id: id });
  expect(logs.data?.map((item) => item.type)).toContain("USER_CREATED");
  expect(logs.data?.map((item) => item.type)).toContain("USER_DISABLED");
  expect(JSON.stringify(logs.data)).not.toContain(password);
});
