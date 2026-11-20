"use server";
import { createClient } from "@/lib/supabase/server";
import { self } from "../lib/server/helpers";
import { getFile } from "@/features/files/lib/server/get-file";
import { profilePicturePolicy } from "@/features/shared/lib/server/profile-picture-policy";
import { profilePictureUrl } from "@/features/shared/lib/profile-picture";
import type { MeResult, MeSnapshot } from "../lib/types";

export const getMe = async (): Promise<MeResult<MeSnapshot>> => {
  const actor = await self();

  if (!actor)
    return { ok: false, error: "Sign in with an active account to continue." };

  const client = await createClient();
  const [{ data: profile, error }, auth] = await Promise.all([
    client
      .from("user")
      .select("id,name,role,picture_file_id,status")
      .eq("id", actor.id)
      .single(),
    client.auth.getUser(),
  ]);

  if (error || !profile || profile.status !== "ACTIVE" || !auth.data.user)
    return { ok: false, error: "Unable to read your active profile." };

  const snapshot: MeSnapshot = {
    authId: actor.auth_id,
    profile,
    username: (auth.data.user.email ?? "").split("@")[0],
    picture: null,
  };

  if (profile.picture_file_id) {
    const file = await getFile(
      profile.picture_file_id,
      actor,
      profilePicturePolicy,
    );
    if (!file.ok || file.warning)
      snapshot.pictureError =
        "Your profile loaded, but its picture could not be read.";
    if (file.ok)
      snapshot.picture = {
        id: file.data.id,
        originalName: file.data.originalName,
        url: profilePictureUrl(file.data.id),
      };
  }

  return { ok: true, data: snapshot };
};
