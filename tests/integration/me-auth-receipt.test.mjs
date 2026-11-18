import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(
  new URL("../../src/features/me/lib/server/auth-receipt.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2020,
  },
}).outputText;
const { createAuthReceipt, verifyAuthReceipt } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);
const secret = "test-signing-key-only";

test("confirmed Auth receipt is bound to the actor and operation", () => {
  const receipt = createAuthReceipt("auth-a", "operation-a", secret, 1000);
  assert.equal(
    verifyAuthReceipt("auth-a", "operation-a", receipt, secret, 2000),
    true,
  );
  assert.equal(
    verifyAuthReceipt("auth-b", "operation-a", receipt, secret, 2000),
    false,
  );
  assert.equal(
    verifyAuthReceipt("auth-a", "operation-b", receipt, secret, 2000),
    false,
  );
  assert.equal(
    verifyAuthReceipt("auth-a", "operation-a", receipt, "wrong-key", 2000),
    false,
  );
});

test("expired and tampered receipts cannot authorize audit completion", () => {
  const receipt = createAuthReceipt("auth-a", "operation-a", secret, 1000);
  assert.equal(
    verifyAuthReceipt(
      "auth-a",
      "operation-a",
      receipt,
      secret,
      1000 + 24 * 60 * 60 * 1000 + 1,
    ),
    false,
  );
  assert.equal(
    verifyAuthReceipt(
      "auth-a",
      "operation-a",
      `9999999999999.${receipt.split(".")[1]}`,
      secret,
      2000,
    ),
    false,
  );
  assert.equal(
    verifyAuthReceipt("auth-a", "operation-a", "malformed", secret, 2000),
    false,
  );
});
