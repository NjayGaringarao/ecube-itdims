import { test } from "node:test";
import assert from "node:assert/strict";
import { loadTypeScript } from "./load-typescript.mjs";
const { gridBounds, visibleCells, screenToCell, zoomAt, fitViewport } =
  loadTypeScript("src/features/deployment/lib/geometry.ts");
const { applyDeploymentAction } = loadTypeScript(
  "src/features/deployment/lib/deployment-actions.ts",
);
const now = "2026-11-13T01:00:00.000Z";
const old = "2026-11-01T00:00:00.000Z";
function fixture() {
  return {
    rooms: [
      { id: "r1", name: "One" },
      { id: "r2", name: "Two" },
    ],
    users: [
      {
        id: "u1",
        name: "One",
        username: "one",
        role: "AGENT",
        status: "ACTIVE",
      },
    ],
    devices: [
      {
        id: "d1",
        type: "MACHINE",
        brand: "Dell",
        model: "One",
        serial_no: "s1",
        condition: "GOOD",
        status: "INVENTORY",
        bundle_id: "b1",
      },
      {
        id: "d2",
        type: "KEYBOARD",
        brand: "Dell",
        model: "Two",
        serial_no: "s2",
        condition: "GOOD",
        status: "INVENTORY",
        bundle_id: "b2",
      },
    ],
    bundles: [
      {
        id: "b1",
        name: "First",
        deployment_id: "p1",
        created_at: old,
        updated_at: old,
      },
      {
        id: "b2",
        name: "Second",
        deployment_id: "p2",
        created_at: old,
        updated_at: old,
      },
      {
        id: "b3",
        name: "Spare",
        deployment_id: null,
        created_at: old,
        updated_at: old,
      },
    ],
    deployments: [
      {
        id: "p1",
        name: "Desk one",
        room_id: "r1",
        coordinate_x: 0,
        coordinate_y: 0,
        type: "WORKSTATION",
      },
      {
        id: "p2",
        name: "Desk two",
        room_id: "r1",
        coordinate_x: 2,
        coordinate_y: 0,
        type: "WORKSTATION",
      },
    ],
    userBundles: [
      { id: "ub1", user_id: "u1", bundle_id: "b1", created_at: old },
    ],
  };
}
const placement = (overrides = {}) => ({
  type: "place",
  bundleId: "b3",
  now,
  deployment: {
    id: "p3",
    name: "New desk",
    room_id: "r1",
    coordinate_x: 1,
    coordinate_y: 1,
    type: "WORKSTATION",
    ...overrides,
  },
});
const draft = (overrides = {}) => ({
  id: "b1",
  name: "First",
  deployment_id: "p1",
  user_ids: ["u1"],
  device_ids: ["d1"],
  ...overrides,
});

test("empty room is a 7x7 signed grid", () =>
  assert.deepEqual(gridBounds([]), { minX: -3, maxX: 3, minY: -3, maxY: 3 }));
test("three-cell padding supports negative coordinates", () =>
  assert.deepEqual(
    gridBounds([
      { coordinate_x: -8, coordinate_y: 12 },
      { coordinate_x: 2, coordinate_y: -4 },
    ]),
    { minX: -11, maxX: 5, minY: -7, maxY: 15 },
  ));
test("sparse world renders only viewport cells", () =>
  assert.ok(
    visibleCells(
      { minX: -100000, maxX: 100000, minY: -100000, maxY: 100000 },
      { x: 0, y: 0, scale: 1 },
      800,
      600,
    ).length <= 40,
  ));
test("negative world coordinates use floor rather than truncation", () =>
  assert.deepEqual(screenToCell({ x: -1, y: -145 }, { x: 0, y: 0, scale: 1 }), {
    x: -1,
    y: -2,
  }));
test("zoom preserves the world point beneath its anchor", () => {
  const before = { x: 70, y: -30, scale: 0.8 };
  const anchor = { x: 340, y: 200 };
  const after = zoomAt(before, anchor, 1.4);
  assert.ok(
    Math.abs(
      (anchor.x - before.x) / before.scale - (anchor.x - after.x) / after.scale,
    ) < 1e-9,
  );
  assert.equal(zoomAt(before, anchor, 100).scale, 2);
});
test("fit places the complete initial grid within the viewport", () => {
  const view = fitViewport(gridBounds([]), 1200, 1000);
  assert.ok(view.x - 3 * 144 * view.scale >= 0);
  assert.ok(view.x + 4 * 144 * view.scale <= 1200);
});
test("fit shows all four map edges on mobile and for expanded bounds", () => {
  for (const [bounds, width, height] of [
    [gridBounds(fixture().deployments), 359, 558],
    [gridBounds([]), 810, 248],
    [{ minX: -30, maxX: 50, minY: -20, maxY: 40 }, 359, 558],
  ]) {
    const view = fitViewport(bounds, width, height);
    assert.ok(view.scale > 0 && view.scale < 0.35);
    assert.ok(view.x + bounds.minX * 144 * view.scale >= 16 - 1e-9);
    assert.ok(view.y + bounds.minY * 144 * view.scale >= 16 - 1e-9);
    assert.ok(
      view.x + (bounds.maxX + 1) * 144 * view.scale <= width - 16 + 1e-9,
    );
    assert.ok(
      view.y + (bounds.maxY + 1) * 144 * view.scale <= height - 16 + 1e-9,
    );
    const anchor = { x: width / 2, y: height / 2 };
    assert.deepEqual(zoomAt(view, anchor, view.scale / 2, view.scale), view);
    const zoomed = zoomAt(view, anchor, view.scale * 1.1, view.scale);
    assert.ok(Math.abs(zoomed.scale - view.scale * 1.1) < 1e-9);
  }
});
test("fit retains a positive finite scale before the container is measured", () => {
  const view = fitViewport(gridBounds([]), 0, 0);
  assert.ok(Number.isFinite(view.scale) && view.scale > 0);
});
test("placement links bundle and deployment atomically without mutating input", () => {
  const state = fixture();
  const before = structuredClone(state);
  const next = applyDeploymentAction(state, placement());
  assert.equal(
    next.bundles.find((item) => item.id === "b3").deployment_id,
    "p3",
  );
  assert.equal(next.deployments.length, 3);
  assert.deepEqual(state, before);
});
test("occupied cells and double deployment are rejected", () => {
  const state = fixture();
  assert.throws(
    () =>
      applyDeploymentAction(
        state,
        placement({ coordinate_x: 0, coordinate_y: 0 }),
      ),
    /occupied/,
  );
  assert.throws(
    () => applyDeploymentAction(state, { ...placement(), bundleId: "b1" }),
    /already deployed/,
  );
});
test("placement validates room, integer coordinates and finite map bounds", () => {
  assert.throws(
    () => applyDeploymentAction(fixture(), placement({ room_id: "missing" })),
    /room/,
  );
  assert.throws(
    () => applyDeploymentAction(fixture(), placement({ coordinate_x: 0.5 })),
    /integer/,
  );
  assert.throws(
    () => applyDeploymentAction(fixture(), placement({ coordinate_x: 100 })),
    /inside/,
  );
});
test("same coordinates in different rooms are allowed", () => {
  const next = applyDeploymentAction(
    fixture(),
    placement({ room_id: "r2", coordinate_x: 0, coordinate_y: 0 }),
  );
  assert.equal(next.deployments.length, 3);
});
test("relocation preserves source identity, other coordinates and assignments", () => {
  const state = fixture();
  const next = applyDeploymentAction(state, {
    type: "move",
    deploymentId: "p1",
    roomId: "r1",
    x: -1,
    y: 1,
    now,
  });
  assert.equal(next.deployments[0].coordinate_x, -1);
  assert.deepEqual(next.deployments[1], state.deployments[1]);
  assert.deepEqual(next.userBundles, state.userBundles);
  assert.deepEqual(next.devices, state.devices);
});
test("swap exchanges bundle links and preserves named deployment coordinates", () => {
  const state = fixture();
  const next = applyDeploymentAction(state, {
    type: "move",
    deploymentId: "p1",
    roomId: "r1",
    x: 2,
    y: 0,
    now,
  });
  assert.equal(next.bundles[0].deployment_id, "p2");
  assert.equal(next.bundles[1].deployment_id, "p1");
  assert.deepEqual(next.deployments, state.deployments);
  assert.deepEqual(next.devices, state.devices);
});
test("invalid moves leave saved state unchanged", () => {
  const state = fixture();
  const before = structuredClone(state);
  assert.throws(
    () =>
      applyDeploymentAction(state, {
        type: "move",
        deploymentId: "p1",
        roomId: "r2",
        x: 0,
        y: 0,
        now,
      }),
    /room/,
  );
  assert.throws(
    () =>
      applyDeploymentAction(state, {
        type: "move",
        deploymentId: "p1",
        roomId: "r1",
        x: 100,
        y: 0,
        now,
      }),
    /inside/,
  );
  assert.deepEqual(state, before);
});
test("removal deletes only the placement and clears the bundle link", () => {
  const state = fixture();
  const next = applyDeploymentAction(state, {
    type: "removePlacement",
    deploymentId: "p1",
    now,
  });
  assert.equal(next.deployments.length, 1);
  assert.equal(next.bundles[0].deployment_id, null);
  assert.deepEqual(next.devices, state.devices);
  assert.deepEqual(next.userBundles, state.userBundles);
});
test("last removal restores empty-room bounds", () => {
  let next = applyDeploymentAction(fixture(), {
    type: "removePlacement",
    deploymentId: "p1",
    now,
  });
  next = applyDeploymentAction(next, {
    type: "removePlacement",
    deploymentId: "p2",
    now,
  });
  assert.deepEqual(gridBounds(next.deployments), gridBounds([]));
});
test("bundle editing preserves assignment IDs and creation timestamps", () => {
  const next = applyDeploymentAction(fixture(), {
    type: "saveBundle",
    bundle: draft({ name: "Renamed" }),
    now,
    linkIds: { u1: "new-id" },
  });
  assert.equal(next.userBundles[0].id, "ub1");
  assert.equal(next.userBundles[0].created_at, old);
  assert.equal(next.bundles[0].created_at, old);
  assert.equal(next.bundles[0].updated_at, now);
});
test("a stale edit cannot steal an assigned device or partially rename a deployment", () => {
  const state = fixture();
  const before = structuredClone(state);
  assert.throws(
    () =>
      applyDeploymentAction(state, {
        type: "editPlacement",
        deployment: { ...state.deployments[0], name: "Changed" },
        bundle: draft({ device_ids: ["d2"] }),
        now,
        linkIds: {},
      }),
    /no longer available/,
  );
  assert.deepEqual(state, before);
});
test("duplicate user IDs collapse into one assignment", () => {
  const next = applyDeploymentAction(fixture(), {
    type: "saveBundle",
    bundle: draft({ user_ids: ["u1", "u1"] }),
    now,
    linkIds: { u1: "new-id" },
  });
  assert.equal(next.userBundles.length, 1);
});
