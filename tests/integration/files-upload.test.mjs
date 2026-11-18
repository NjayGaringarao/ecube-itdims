import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const compile = (path) =>
  ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;

const configSource = compile("../../next.config.ts");
const publicConfig = (env) => {
  const exports = {};
  vm.runInNewContext(configSource, { exports, process: { env } });
  return exports.default.env;
};

test("browser configuration supports legacy URL/key aliases without exposing the secret", () => {
  const config = publicConfig({
    SUPABASE_PROJECT_URL: "http://127.0.0.1:54321",
    SUPABASE_PUBLISHABLE_KEY: "public-key",
    SUPABASE_SECRET_KEY: "server-secret-fixture",
  });
  assert.equal(config.NEXT_PUBLIC_SUPABASE_URL, "http://127.0.0.1:54321");
  assert.equal(config.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "public-key");
  assert.equal(Object.keys(config).length, 2);
  assert.equal(JSON.stringify(config).includes("server-secret-fixture"), false);
});

test("explicit browser values take precedence and the legacy anon key stays supported", () => {
  const config = publicConfig({
    NEXT_PUBLIC_SUPABASE_URL: "https://public.example.invalid",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "explicit-key",
    SUPABASE_PROJECT_URL: "https://legacy.example.invalid",
    SUPABASE_PUBLISHABLE_KEY: "legacy-key",
  });
  assert.equal(
    config.NEXT_PUBLIC_SUPABASE_URL,
    "https://public.example.invalid",
  );
  assert.equal(config.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "explicit-key");
  assert.equal(
    publicConfig({ NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key" })
      .NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    "anon-key",
  );
});

const uploadSource = compile("../../src/features/files/lib/upload-file.ts");
const uploadWith = (createClient) => {
  const exports = {};
  vm.runInNewContext(uploadSource, {
    exports,
    require: (name) => {
      assert.equal(name, "@/lib/supabase/client");
      return { createClient };
    },
  });
  return exports.uploadFile;
};

test("client initialization and transport exceptions return retryable upload failures", async () => {
  for (const createClient of [
    () => {
      throw new Error("Unavailable browser configuration");
    },
    () => ({
      storage: {
        from: () => ({
          uploadToSignedUrl: async () => {
            throw new Error("Network disconnected");
          },
        }),
      },
    }),
  ]) {
    const result = await uploadWith(createClient)(
      {
        id: "upload",
        bucket: "pictures",
        path: "owned/key",
        token: "upload-token",
      },
      {},
    );
    assert.equal(result.ok, false);
    assert.match(result.error, /saved record is unchanged/);
    assert.equal(result.reloadRequired, undefined);
    assert.equal(result.error.includes("upload-token"), false);
  }
});
