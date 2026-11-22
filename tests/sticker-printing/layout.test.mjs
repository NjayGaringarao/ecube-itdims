import assert from "node:assert/strict";
import test from "node:test";
import { packStickers } from "../../src/features/sticker-printing/lib/pack-stickers.ts";
import {
  printableArea,
  STICKER_HEIGHT_MM,
  SURFACE_STICKER_WIDTH_MM,
  WIRE_STICKER_WIDTH_MM,
} from "../../src/features/sticker-printing/constants/print-dimensions.ts";
import { stickerLabelWarnings } from "../../src/features/sticker-printing/lib/sticker-label-validation.ts";

const label = (deviceId, template, copies = 1, overrides = {}) => ({
  device_id: deviceId,
  device_type: template === "WIRE" ? "MOUSE" : "MACHINE",
  device_status: "INVENTORY",
  brand: null,
  model: null,
  bundle_name: "IT-PC01",
  user_names: ["Nino Jr Garingarao"],
  user_label: "Nino Jr Garingarao",
  template,
  copies,
  ...overrides,
});

test("physical sticker and default printable dimensions remain fixed", () => {
  assert.equal(SURFACE_STICKER_WIDTH_MM, 30);
  assert.equal(WIRE_STICKER_WIDTH_MM, 65);
  assert.equal(STICKER_HEIGHT_MM, 10);
  assert.deepEqual(printableArea(), { width: 204, rows: 29 });
});

test("wire and surface rows share a sheet with a 3 mm gap", () => {
  const input = [
    label("MS-0002", "WIRE", 2),
    label("M-0001", "SURFACE", 3),
    label("MS-0001", "WIRE"),
  ];
  const first = packStickers(input);
  const second = packStickers(input);
  assert.deepEqual(first, second);
  assert.deepEqual(
    first.map((page) => page.rows.map((row) => row.items.map((item) => item.template))),
    [[["WIRE", "WIRE", "WIRE"], ["SURFACE", "SURFACE", "SURFACE"]]],
  );
  assert.deepEqual(first[0].rows.map((row) => row.gapBeforeMm), [0, 3]);
  assert.equal(first.flatMap((page) => page.rows).flatMap((row) => row.items).length, 6);
  for (const page of first) {
    assert.ok(page.rows.length <= 29);
    for (const row of page.rows) assert.ok(row.used <= 204);
  }
});

test("a template starts on the next sheet if its row and gap do not fit", () => {
  const pages = packStickers([label("MS-0001", "WIRE"), label("M-0001", "SURFACE")], 204, 2);
  assert.deepEqual(pages.map((page) => page.rows[0].gapBeforeMm), [0, 0]);
});

test("packing starts another page at the row boundary", () => {
  const pages = packStickers([label("M-0001", "SURFACE", 7)], 30, 2);
  assert.equal(pages.length, 4);
  assert.deepEqual(pages.map((page) => page.rows.length), [2, 2, 2, 1]);
});

test("text overflow is surfaced as a warning instead of being silent", () => {
  assert.deepEqual(stickerLabelWarnings(label("M-0001", "SURFACE")), []);
  const warnings = stickerLabelWarnings(
    label("MACHINE-IDENTIFIER-TOO-LONG", "SURFACE", 1, {
      bundle_name: "AN-EXCESSIVELY-LONG-BUNDLE-NAME",
      user_label: "Alexandria, Bartholomew, and Christopher",
    }),
  );
  assert.equal(warnings.length, 3);
});
