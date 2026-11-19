// Retry durable file cleanup. Run from project root: node scripts/maintenance/cleanup_files.mjs
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
for (const name of [".env.local", ".env"]) {
  const path = fileURLToPath(new URL(`../../${name}`, import.meta.url));
  if (existsSync(path)) loadEnvFile(path);
}
const env = process.env;
const url =
  env.SUPABASE_URL || env.SUPABASE_PROJECT_URL || env.NEXT_PUBLIC_SUPABASE_URL;
if (!url || !env.SUPABASE_SECRET_KEY)
  throw new Error(
    "Set the Supabase URL and SUPABASE_SECRET_KEY in the root .env.local.",
  );
const client = createClient(url, env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
let removed = 0,
  failed = 0;
// Bounded run; rerun or schedule this command to drain additional work.
for (let batch = 0; batch < 100; batch++) {
  const { data, error } = await client.rpc("claim_file_cleanup");
  if (error)
    throw new Error(
      "Unable to claim file cleanup work. No unclaimed objects were touched.",
    );
  if (!data.length) break;
  for (const task of data) {
    try {
      const deletion = await client.storage
        .from(task.bucket)
        .remove([task.path]);
      const finished = await client.rpc("finish_file_cleanup", {
        p_id: task.id,
        p_token: task.token,
        p_deleted: !deletion.error,
      });
      if (deletion.error || finished.error) {
        failed++;
        console.error(`${task.id}: cleanup retained for retry.`);
      } else removed++;
    } catch {
      failed++;
      console.error(
        `${task.id}: result uncertain; claim will expire for safe retry.`,
      );
    }
  }
}
console.log(
  `File cleanup: ${removed} completed, ${failed} retained for retry.`,
);
if (failed) process.exitCode = 1;
