"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { defaultAccountPassword } from "@/constants/auth";
import { usernamePattern } from "@/constants/regex";

export async function signIn(_previous: { error: string }, form: FormData) {
  const username = String(form.get("username") ?? "")
    .trim()
    .toLowerCase();

  const password = String(form.get("password") ?? "");

  const failure = {
    error: "Unable to sign in. Check your credentials and account access.",
  };

  if (!usernamePattern.test(username) || !password) return failure;
  const client = await createClient();

  const { data, error } = await client.auth.signInWithPassword({
    email: `${username}@gmail.com`,
    password,
  });

  if (error || !data.user) return failure;

  const admin = createAdminClient();
  const { data: profile, error: profileError } = await admin
    .from("user")
    .select("id,status")
    .eq("auth_id", data.user.id)
    .maybeSingle();

  if (profileError || !profile || profile.status !== "ACTIVE") {
    await client.auth.signOut({ scope: "local" });
    return failure;
  }

  if (password === defaultAccountPassword) {
    const marked = await admin.auth.admin.updateUserById(data.user.id, {
      app_metadata: {
        ...data.user.app_metadata,
        must_change_password: true,
      },
    });
    if (marked.error) {
      return {
        error:
          "Unable to prepare your required password change. Please try again or contact an administrator.",
      };
    }
  }

  redirect("/dashboard");
}

export async function signOut(_previous: { error: string }) {
  void _previous;
  const client = await createClient();
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) return { error: "Unable to sign out. Please try again." };
  redirect("/");
}
