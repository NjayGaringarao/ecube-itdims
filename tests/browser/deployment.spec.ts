import { test, expect, type Page } from "@playwright/test";
import { GRID } from "../../src/features/deployment/constant/deployment";

async function cellPoint(page: Page, x: number, y: number) {
  await page.getByRole("button", { name: "Fit map", exact: true }).click();
  const region = page.getByTestId("deployment-map");
  await expect(region.locator("canvas")).toBeVisible();
  const text = await page.getByTestId("map-summary").innerText();
  const match = text.match(/X (-?\d+) to (-?\d+).*Y (-?\d+) to (-?\d+)/)!;
  const [minX, maxX, minY, maxY] = match.slice(1).map(Number);
  const box = (await region.boundingBox())!;
  // content size excludes the border around the canvas.
  const width = box.width - 2,
    height = box.height - 2;
  const worldWidth = (maxX - minX + 1) * GRID.cellSize,
    worldHeight = (maxY - minY + 1) * GRID.cellSize;
  const scale = Math.min(
    1,
    Math.max(1, width - 32) / worldWidth,
    Math.max(1, height - 32) / worldHeight,
  );
  return {
    x:
      box.x +
      1 +
      (width - worldWidth * scale) / 2 +
      (x - minX + 0.5) * GRID.cellSize * scale,
    y:
      box.y +
      1 +
      (height - worldHeight * scale) / 2 +
      (y - minY + 0.5) * GRID.cellSize * scale,
  };
}
async function navigate(page: Page, label: string) {
  const dialog = page.getByRole("dialog").last();
  if (await dialog.isVisible())
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: label, exact: true })
    .click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/deployment");
  await expect(
    page.getByTestId("deployment-map").locator("canvas"),
  ).toBeVisible();
});

test("deploy, edit, and remove without losing local bundle contents", async ({
  page,
}) => {
  const at = await cellPoint(page, 1, 1);
  await page.mouse.click(at.x, at.y);
  const add = page.getByRole("dialog", { name: "Create deployment", exact: true });
  await expect(add).toBeVisible();
  await add.getByRole("button", { name: /Select Bundle/ }).click();
  await page.getByRole("dialog", { name: "Select Bundle", exact: true }).getByRole("button", { name: /Spare workstation/ }).click();
  await add.getByRole("button", { name: "Deploy bundle", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Bundle deployed");
  const occupied = await cellPoint(page, 1, 1);
  await page.mouse.click(occupied.x, occupied.y);
  const edit = page.getByRole("dialog", {
    name: "Edit deployment",
    exact: true,
  });
  await edit.getByLabel("Bundle name", { exact: true }).fill("Mapped spare");
  await edit.getByRole("button", { name: /Add user/ }).click();
  await page
    .getByRole("dialog", { name: "Add user", exact: true })
    .getByRole("button", { name: /Isabella Cruz/ })
    .click();
  await edit.getByRole("button", { name: /Add device/ }).click();
  const picker = page.getByRole("dialog", { name: "Add device", exact: true });
  await picker.getByLabel("Type", { exact: true }).selectOption("KEYBOARD");
  await picker.getByRole("button", { name: /MX Keys/ }).click();
  await edit.getByRole("button", { name: "Save changes", exact: true }).click();
  const savedPoint = await cellPoint(page, 1, 1);
  await page.mouse.click(savedPoint.x, savedPoint.y);
  await expect(edit.getByLabel("Bundle name", { exact: true })).toHaveValue(
    "Mapped spare",
  );
  await expect(
    edit.getByRole("button", { name: "Isabella Cruz icruz", exact: true }),
  ).toBeVisible();
  await expect(
    edit.getByText("K-0002 Logitech MX Keys", { exact: true }),
  ).toBeVisible();
  await edit.getByRole("button", { name: "Cancel", exact: true }).click();
  const point = await cellPoint(page, 1, 1);
  await page.mouse.click(point.x, point.y);
  await page
    .getByRole("dialog", { name: "Edit deployment", exact: true })
    .getByRole("button", { name: "Remove from map", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Remove bundle from map?", exact: true })
    .getByRole("button", { name: "Remove from map", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("preserved");
  const released = await cellPoint(page, 1, 1);
  await page.mouse.click(released.x, released.y);
  await add.getByRole("button", { name: /Select Bundle/ }).click();
  await page.getByRole("dialog", { name: "Select Bundle", exact: true }).getByRole("button", { name: /Mapped spare/ }).click();
  await expect(
    add.getByText("Users: Isabella Cruz", { exact: true }),
  ).toBeVisible();
  await expect(add.getByText(/Devices: K-0002 Logitech MX Keys/)).toBeVisible();
});

test("room maps, draft preservation, filter options, and cancellation", async ({
  page,
}) => {
  await page.getByLabel("Map room", { exact: true }).selectOption("R-003");
  await expect(page.getByTestId("map-summary")).toContainText("X -3 to 3");
  const empty = await cellPoint(page, 0, 0);
  await page.mouse.click(empty.x, empty.y);
  const add = page.getByRole("dialog", { name: "Create deployment", exact: true });
  await add.getByRole("button", { name: /Select Bundle/ }).click();
  await page.getByRole("dialog", { name: "Select Bundle", exact: true }).getByRole("button", { name: /Spare workstation/ }).click();
  await add
    .getByLabel("Deployment name", { exact: true })
    .fill("Unsaved placement");
  await page.setViewportSize({ width: 760, height: 900 });
  await expect(add.getByLabel("Deployment name", { exact: true })).toHaveValue(
    "Unsaved placement",
  );
  await add.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByTestId("map-summary")).toContainText("0 deployed");
  await page.getByLabel("Map room", { exact: true }).selectOption("R-001");
  const first = await cellPoint(page, 0, 0);
  await page.mouse.click(first.x, first.y);
  await page
    .getByRole("dialog", { name: "Edit deployment", exact: true })
    .getByRole("button", { name: /Add device/ })
    .click();
  const picker = page.getByRole("dialog", { name: "Add device", exact: true });
  await picker
    .getByLabel("Type", { exact: true })
    .selectOption("LOAD_BALANCER");
  await expect(
    picker.getByText("No available devices match your search and type."),
  ).toBeVisible();
});

test("long-press swaps and relocates; ordinary dragging pans", async ({
  page,
}) => {
  const from = await cellPoint(page, 0, 0);
  const to = await cellPoint(page, 2, 0);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.waitForTimeout(GRID.longPressMs + 80);
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByRole("status")).toContainText("swapped");
  await page.mouse.click(to.x, to.y);
  const edit = page.getByRole("dialog", {
    name: "Edit deployment",
    exact: true,
  });
  await expect(edit.getByLabel("Bundle name", { exact: true })).toHaveValue(
    "W 2024-002",
  );
  await edit.getByRole("button", { name: "Cancel", exact: true }).click();
  const start = await cellPoint(page, 2, 0),
    end = await cellPoint(page, 1, 1);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.waitForTimeout(GRID.longPressMs + 80);
  await page.mouse.move(end.x, end.y, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByRole("status")).toContainText("relocated");
  const pan = await cellPoint(page, -1, -1);
  await page.mouse.move(pan.x, pan.y);
  await page.mouse.down();
  await page.mouse.move(pan.x + 50, pan.y + 40, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const before = await page.getByTestId("map-summary").innerText();
  const zoomBefore = await page.getByTestId("map-zoom").innerText();
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -100);
  await page.keyboard.up("Control");
  await expect(page.getByTestId("map-summary")).toHaveText(before);
  await expect(page.getByTestId("map-zoom")).not.toHaveText(zoomBefore);
});

test("two-finger gestures and single-finger long press do not select accidentally", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name !== "touch", "Touch protocol check.");
  const session = await context.newCDPSession(page);
  const p = await cellPoint(page, 0, 0);
  const send = (
    type: "touchStart" | "touchEnd" | "touchMove" | "touchCancel",
    points: { x: number; y: number; id: number }[],
  ) => session.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  await send("touchStart", [{ ...p, id: 0 }]);
  await send("touchStart", [
    { ...p, id: 0 },
    { x: p.x + 60, y: p.y + 30, id: 1 },
  ]);
  await send("touchMove", [
    { x: p.x - 20, y: p.y - 15, id: 0 },
    { x: p.x + 100, y: p.y + 65, id: 1 },
  ]);
  await send("touchEnd", []);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const from = await cellPoint(page, 0, 0),
    to = await cellPoint(page, 1, 1);
  await send("touchStart", [{ ...from, id: 0 }]);
  await page.waitForTimeout(GRID.longPressMs + 80);
  await send("touchMove", [{ ...to, id: 0 }]);
  await send("touchEnd", []);
  await expect(page.getByRole("status")).toContainText("relocated");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("keyboard selection and cancelling an armed drag leave placements intact", async ({
  page,
}) => {
  const map = page.getByTestId("deployment-map");
  await map.focus();
  await page.keyboard.press("Enter");
  const edit = page.getByRole("dialog", {
    name: "Edit deployment",
    exact: true,
  });
  await expect(edit.getByLabel("Bundle name", { exact: true })).toHaveValue(
    "W 2024-002",
  );
  await edit.getByRole("button", { name: "Cancel", exact: true }).click();
  const from = await cellPoint(page, 0, 0),
    to = await cellPoint(page, 1, 1);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.waitForTimeout(GRID.longPressMs + 80);
  await page.keyboard.press("Escape");
  await page.mouse.move(to.x, to.y);
  await page.mouse.up();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const original = await cellPoint(page, 0, 0);
  await page.mouse.click(original.x, original.y);
  await expect(
    page
      .getByRole("dialog", { name: "Edit deployment", exact: true })
      .getByLabel("Bundle name", { exact: true }),
  ).toHaveValue("W 2024-002");
});

test("deployment preview is isolated from other workspaces", async ({
  page,
}) => {
  const point = await cellPoint(page, 0, 0);
  await page.mouse.click(point.x, point.y);
  const edit = page.getByRole("dialog", {
    name: "Edit deployment",
    exact: true,
  });
  await edit.getByLabel("Bundle name", { exact: true }).fill("Map-only change");
  await edit.getByRole("button", { name: "Save changes", exact: true }).click();
  await navigate(page, "Bundles");
  await expect(page.getByRole("button", { name: /W 2024-002/ })).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Map-only change/ }),
  ).toHaveCount(0);
});
