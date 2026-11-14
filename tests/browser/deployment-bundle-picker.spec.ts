import { test, expect } from "@playwright/test";

test("select a bundle through the tile and preserve the draft when dismissing the picker", async ({ page }) => {
  await page.goto("/deployment");
  const map = page.getByTestId("deployment-map");
  await expect(map.locator("canvas")).toBeVisible();
  await map.focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  const create = page.getByRole("dialog", { name: "Create deployment", exact: true });
  await expect(create).toBeVisible();
  await expect(create.getByRole("button", { name: "Deploy bundle", exact: true })).toBeDisabled();
  await create.getByLabel("Deployment name", { exact: true }).fill("Picker test");
  await create.getByRole("button", { name: /Select Bundle/ }).click();
  const picker = page.getByRole("dialog", { name: "Select Bundle", exact: true });
  await expect(picker).toBeVisible();
  await picker.getByLabel("Search bundles").fill("no matching bundle");
  await expect(picker.getByText(/No undeployed bundles match/)).toBeVisible();
  await picker.getByLabel("Search bundles").fill("");
  const choice = picker.getByRole("button").filter({ has: page.locator("p", { hasText: /PC 3/ }) });
  await choice.click();
  await expect(picker).not.toBeVisible();
  await expect(create.getByRole("button", { name: /PC 3/ })).toBeVisible();
  await expect(create.getByRole("button", { name: "Deploy bundle", exact: true })).toBeEnabled();
  await create.getByRole("button", { name: /Select Bundle/ }).click();
  await picker.getByRole("button", { name: "Close", exact: true }).click();
  await expect(create.getByLabel("Deployment name", { exact: true })).toHaveValue("Picker test");
  await expect(create.getByRole("button", { name: /PC 3/ })).toBeVisible();
});
