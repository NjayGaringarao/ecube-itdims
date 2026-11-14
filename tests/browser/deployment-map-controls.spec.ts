import { test, expect } from "@playwright/test";

test("Fit map does not select a cell with pointer or keyboard activation", async ({ page, isMobile }) => {
  await page.goto("/deployment");
  const map = page.getByTestId("deployment-map");
  await expect(map.locator("canvas")).toBeVisible();
  // Put the controls over the grid so an accidental pointer selection is observable.
  await map.locator("[data-map-controls]").evaluate((element) => {
    const controls = element as HTMLElement;
    controls.style.top = "50%";
    controls.style.left = "50%";
    controls.style.bottom = "auto";
    controls.style.right = "auto";
    controls.style.transform = "translate(-50%, -50%)";
  });
  const fit = page.getByRole("button", { name: "Fit map", exact: true });
  if (isMobile) await fit.tap();
  else await fit.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(fit).toBeFocused();
  for (const key of ["Enter", "Space"]) {
    await fit.press(key);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await map.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Edit deployment", exact: true })).toBeVisible();
});
