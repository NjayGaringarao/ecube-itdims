import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const typescript = require("typescript");
const sourcePath = fileURLToPath(
  new URL(
    "../../src/features/deployment/lib/focus-cell-bounds.ts",
    import.meta.url,
  ),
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
const { focusCellBounds } = await import(
  `data:text/javascript;base64,${Buffer.from(implementation).toString("base64")}`
);

test("pads a single focus cell by one cell in every direction", () => {
  assert.deepEqual(focusCellBounds([{ cell: { x: 4, y: -2 } }]), {
    minX: 3,
    maxX: 5,
    minY: -3,
    maxY: -1,
  });
});

test("fits the full extent of multiple focused cells", () => {
  assert.deepEqual(
    focusCellBounds([
      { cell: { x: -3, y: 7 } },
      { cell: { x: 5, y: -1 } },
    ]),
    { minX: -4, maxX: 6, minY: -2, maxY: 8 },
  );
});

test("returns no focus bounds for an empty list", () => {
  assert.equal(focusCellBounds([]), null);
});
