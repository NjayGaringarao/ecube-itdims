import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { canManage } from "./access";

export const getActor = cache(async () => {
  const client = await createClient();

  const {
    data: { user },
    error,
  } = await client.auth.getUser();

  if (error || !user) return null;

  const query = user.app_metadata.must_change_password === true
    ? createAdminClient().from("user")
    : client.from("user");
  const { data: profile, error: profileError } = await query
    .select("id,auth_id,name,role,status,picture_file_id")
    .eq("auth_id", user.id)
    .maybeSingle();

  if (profileError)
    throw new Error("Unable to load your account. Please try again.");

  if (!profile || profile.status !== "ACTIVE") return null;

  return {
    ...profile,
    email: user.email ?? "",
    mustChangePassword: user.app_metadata.must_change_password === true,
  };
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
