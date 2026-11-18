import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";
import { loadEnvFile } from "node:process";
import { randomUUID } from "node:crypto";
import ts from "typescript";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";

// Compile the pure verifier without importing Next.js or server-only action modules.
const require = createRequire(import.meta.url);
const source = readFileSync(
  new URL("../../src/features/files/lib/server/verify-image.ts", import.meta.url),
  "utf8",
);
const compiled = ts
  .transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2020,
    },
  })
  .outputText.replace(
    'from "sharp"',
    `from ${JSON.stringify(pathToFileURL(require.resolve("sharp")).href)}`,
  );
const { verifyImage } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);
const max = 20 * 1024 * 1024;
const image = () =>
  sharp({
    create: { width: 12, height: 12, channels: 3, background: "#4e8588" },
  });

test("server fully decodes supported image formats", async () => {
  for (const [mime, bytes] of [
    ["image/png", await image().png().toBuffer()],
    ["image/jpeg", await image().jpeg().toBuffer()],
    ["image/webp", await image().webp().toBuffer()],
  ]) {
    assert.deepEqual(await verifyImage(bytes, mime, max), {
      mime_type: mime,
      size_bytes: bytes.length,
    });
  }
});

test("corrupt files and MIME spoofing are rejected", async () => {
  await assert.rejects(
    verifyImage(Buffer.from("not an image"), "image/png", max),
  );
  await assert.rejects(
    verifyImage(await image().jpeg().toBuffer(), "image/png", max),
  );
  await assert.rejects(
    verifyImage(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>',
      ),
      "image/png",
      max,
    ),
  );
  const png = await image().png().toBuffer();
  await assert.rejects(verifyImage(png.subarray(0, 40), "image/png", max));
});

test("size limits reject empty/oversize objects and include the exact boundary", async () => {
  await assert.rejects(verifyImage(Buffer.alloc(0), "image/png", max));
  await assert.rejects(verifyImage(Buffer.alloc(max + 1), "image/png", max));
  const png = await image().png().toBuffer();
  assert.equal(
    (await verifyImage(png, "image/png", png.length)).size_bytes,
    png.length,
  );
  const boundary = Buffer.concat([png, Buffer.alloc(max - png.length)]);
  assert.equal((await verifyImage(boundary, "image/png", max)).size_bytes, max);
});

test(
  "local Storage uploads are private, immutable, and readable by authorized URL",
  { skip: process.env.BP07_LOCAL_STORAGE !== "1" },
  async () => {
    for (const name of [".env.local", ".env"]) {
      const path = fileURLToPath(new URL(`../../${name}`, import.meta.url));
      if (existsSync(path)) loadEnvFile(path);
    }
    const env = process.env;
    const url =
      env.SUPABASE_URL ||
      env.SUPABASE_PROJECT_URL ||
      env.NEXT_PUBLIC_SUPABASE_URL;
    if (!url || !["localhost", "127.0.0.1"].includes(new URL(url).hostname))
      throw new Error("Storage writes require a verified local Supabase URL.");
    const key =
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_PUBLISHABLE_KEY;
    if (!env.SUPABASE_SECRET_KEY || !key)
      throw new Error("Local Supabase keys are required.");
    const options = {
      auth: { persistSession: false, autoRefreshToken: false },
    };
    const admin = createClient(url, env.SUPABASE_SECRET_KEY, options);
    const anonymous = createClient(url, key, options);
    const path = `${randomUUID()}/${randomUUID()}.png`;
    const bytes = await image().png().toBuffer();
    try {
      const prepared = await admin.storage
        .from("profile-pictures")
        .createSignedUploadUrl(path, { upsert: false });
      assert.ok(prepared.data?.token, "Signed upload authorization failed");
      const expiry = JSON.parse(
        Buffer.from(prepared.data.token.split(".")[1], "base64url").toString(),
      ).exp;
      assert.ok(
        Number.isFinite(expiry) && expiry * 1000 > Date.now(),
        "Signed authorization has no valid expiry",
      );
      const upload = await anonymous.storage
        .from("profile-pictures")
        .uploadToSignedUrl(path, prepared.data.token, bytes, {
          contentType: "image/png",
        });
      assert.equal(!!upload.error, false, "Signed upload failed");
      const overwrite = await anonymous.storage
        .from("profile-pictures")
        .uploadToSignedUrl(path, prepared.data.token, bytes, {
          contentType: "image/png",
        });
      assert.equal(
        !!overwrite.error,
        true,
        "Immutable object key was overwritten",
      );
      const unauthorized = await anonymous.storage
        .from("profile-pictures")
        .download(path);
      assert.equal(
        !!unauthorized.error,
        true,
        "Private image was readable anonymously",
      );
      const signed = await admin.storage
        .from("profile-pictures")
        .createSignedUrl(path, 60);
      assert.ok(signed.data?.signedUrl, "Signed image read failed");
      const response = await fetch(signed.data.signedUrl);
      assert.equal(response.status, 200);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
      await verifyImage(bytes, "image/png", max);
    } finally {
      const cleanup = await admin.storage
        .from("profile-pictures")
        .remove([path]);
      assert.equal(!!cleanup.error, false, "Storage fixture cleanup failed");
    }
  },
);
