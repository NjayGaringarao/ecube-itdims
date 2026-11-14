import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { canManage } from "./access";

export const getActor = cache(async () => {
  const client = await createClient();

  const {
    data: { user },
    error,
  } = await client.auth.getUser();

  if (error || !user) return null;

  const { data: profile, error: profileError } = await client
    .from("user")
    .select("id,auth_id,name,role,status,picture_file_id")
    .eq("auth_id", user.id)
    .maybeSingle();

  if (profileError)
    throw new Error("Unable to load your account. Please try again.");

  if (!profile || profile.status !== "ACTIVE") return null;

  return { ...profile, email: user.email ?? "" };
});

export type Actor = NonNullable<Awaited<ReturnType<typeof getActor>>>;

export async function requireActor() {
  const actor = await getActor();
  if (!actor) redirect("/?access=required");
  return actor;
}

export async function requireManager() {
  const actor = await requireActor();
  if (!canManage(actor.role)) redirect("/dashboard");
  return actor;
}
