import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL("../../../", import.meta.url));

export function loadRootEnvironment() {
  for (const name of [".env.local", ".env"]) {
    const path = fileURLToPath(new URL(`../../../${name}`, import.meta.url));
    if (existsSync(path)) loadEnvFile(path);
  }
}

export function getLocalSupabaseConfig() {
  const url =
    process.env.SUPABASE_URL ||
    process.env.SUPABASE_PROJECT_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;

  if (!url || !key)
    throw new Error(
      "Set the Supabase URL and SUPABASE_SECRET_KEY in the project root .env.local.",
    );

  let target;
  try {
    target = new URL(url);
  } catch {
    throw new Error("The configured Supabase URL is invalid.");
  }

  if (!["localhost", "127.0.0.1", "[::1]"].includes(target.hostname))
    throw new Error(
      `Backup and restore are local-only; refusing target ${target.origin}.`,
    );

  return { url: target.origin, key };
}

export { projectRoot };
