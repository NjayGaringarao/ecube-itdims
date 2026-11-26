import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const typescript = require("typescript");
const sourcePath = fileURLToPath(
  new URL("../../src/features/borrows/lib/borrow-room-maps.ts", import.meta.url),
);
const implementation = typescript.transpileModule(
  readFileSync(sourcePath, "utf8"),
  {
    compilerOptions: {
      module: typescript.ModuleKind.ESNext,
      target: typescript.ScriptTarget.ES2022,
    },
  },
).outputText;
const { groupBorrowTargetsByRoom } = await import(
  `data:text/javascript;base64,${Buffer.from(implementation).toString("base64")}`
);

const borrow = (sourceBundleId = "origin", receiverBundleId = "receiver") => ({
  id: "borrow",
  source_bundle_id: sourceBundleId,
  receiving_bundle_id: receiverBundleId,
  source: sourceBundleId ? "Origin bundle" : null,
  receiver: "Receiving bundle",
  devices: [],
});

const stateWith = (placements) => ({
  bundles: [
    { id: "origin", name: "Origin bundle", deployment_id: "origin-deployment" },
    { id: "receiver", name: "Receiving bundle", deployment_id: "receiver-deployment" },
  ],
  deployments: placements,
  rooms: [
    { id: "room-a", name: "Room A" },
    { id: "room-b", name: "Room B" },
  ],
});

const placement = (id, roomId, x, y) => ({
  id,
  name: `${id} placement`,
  room_id: roomId,
  coordinate_x: x,
  coordinate_y: y,
  type: "WORKSTATION",
});

test("groups both deployed borrow targets into one room map", () => {
  const maps = groupBorrowTargetsByRoom(
    borrow(),
    stateWith([
      placement("origin-deployment", "room-a", 2, 3),
      placement("receiver-deployment", "room-a", 5, 6),
    ]),
  );

  assert.equal(maps.length, 1);
  assert.equal(maps[0].room.id, "room-a");
  assert.deepEqual(
    maps[0].focusCells.map(({ cell, label }) => ({ cell, label })),
    [
      { cell: { x: 2, y: 3 }, label: "Origin: Origin bundle" },
      { cell: { x: 5, y: 6 }, label: "Receiving: Receiving bundle" },
    ],
  );
  assert.notEqual(maps[0].focusCells[0].color, maps[0].focusCells[1].color);
});

test("returns separate room maps when borrow targets are in different rooms", () => {
  const maps = groupBorrowTargetsByRoom(
    borrow(),
    stateWith([
      placement("origin-deployment", "room-a", 2, 3),
      placement("receiver-deployment", "room-b", -4, 8),
    ]),
  );

  assert.deepEqual(
    maps.map(({ room, focusCells }) => ({
      room: room.id,
      labels: focusCells.map((item) => item.label),
    })),
    [
      { room: "room-a", labels: ["Origin: Origin bundle"] },
      { room: "room-b", labels: ["Receiving: Receiving bundle"] },
    ],
  );
});

test("keeps a deployed receiver map when the origin is unallocated", () => {
  const maps = groupBorrowTargetsByRoom(
    borrow(null),
    stateWith([placement("receiver-deployment", "room-b", -4, 8)]),
  );

  assert.deepEqual(
    maps.map(({ room, focusCells }) => ({
      room: room.id,
      labels: focusCells.map((item) => item.label),
    })),
    [{ room: "room-b", labels: ["Receiving: Receiving bundle"] }],
  );
});

test("omits undeployed endpoints without fabricating cells", () => {
  const maps = groupBorrowTargetsByRoom(
    borrow(),
    stateWith([]),
  );

  assert.deepEqual(maps, []);
});
