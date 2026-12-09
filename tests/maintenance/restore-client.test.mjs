import assert from "node:assert/strict";
import test from "node:test";
import { readDeviceRows } from "../../scripts/maintenance/lib/restore-client.mjs";

const legacyDevice = {
  id: "MS-0001",
  bundle_id: null,
  type: "MOUSE",
  brand: null,
  model: null,
  serial_no: null,
  condition: "GOOD",
  status: "INVENTORY",
};

const makeClient = (respond) => ({
  from: (table) => ({
    select: (columns) => ({
      order: (orderBy) => ({
        range: (start, end) => respond({ table, columns, orderBy, start, end }),
      }),
    }),
  }),
});

test("reads legacy devices as null remarks when the column is not installed", async () => {
  const selections = [];
  const client = makeClient((query) => {
    selections.push(query.columns);
    return query.columns.includes("remarks")
      ? {
          data: null,
          error: {
            code: "42703",
            message: "column device.remarks does not exist",
          },
        }
      : { data: [legacyDevice], error: null };
  });

  assert.deepEqual(await readDeviceRows(client), [
    { ...legacyDevice, remarks: null },
  ]);
  assert.equal(selections.length, 2);
  assert.match(selections[0], /remarks/);
  assert.doesNotMatch(selections[1], /remarks/);
});

test("does not treat a stale schema cache as a missing database column", async () => {
  let reads = 0;
  const client = makeClient(({ columns }) => {
    reads++;
    return {
      data: null,
      error: columns.includes("remarks")
        ? { code: "PGRST204", message: "remarks is missing from the schema cache" }
        : { code: "42501", message: "permission denied" },
    };
  });

  await assert.rejects(readDeviceRows(client), /Unable to read device \(PGRST204\)/);
  assert.equal(reads, 1);
});
