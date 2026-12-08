import { uuidPattern } from "@/constants/regex";
import { canManage } from "@/features/app-shell/lib/access";
import { getActor } from "@/features/app-shell/lib/actor";
import { streamFile } from "@/features/files/lib/server/stream-file";
import { profilePicturePolicy } from "@/features/shared/lib/server/profile-picture-policy";
import { profilePictureThumbnail } from "@/features/shared/lib/server/profile-picture-thumbnail";
import { createClient } from "@/lib/supabase/server";

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

const unavailable = () => new Response(null, { status: 404, headers: privateHeaders });

export const GET = async (
  request: Request,
  context: RouteContext<"/api/files/profile-pictures/[fileId]">,
) => {
  const { fileId } = await context.params;
  try {
    const actor = await getActor();
    if (!actor)
      return new Response(null, { status: 401, headers: privateHeaders });
    if (!uuidPattern.test(fileId)) return unavailable();

    let ownerAuthId = actor.auth_id;
    if (actor.picture_file_id !== fileId) {
      if (!canManage(actor.role)) return unavailable();
      const client = await createClient();
      const { data, error } = await client
        .from("user")
        .select("auth_id")
        .eq("picture_file_id", fileId)
        .maybeSingle();
      if (error || !data) return unavailable();
      ownerAuthId = data.auth_id;
    }

    const file = await streamFile(fileId, actor, profilePicturePolicy, ownerAuthId);
    if (!file.ok) return unavailable();

    const { body, mimeType, sizeBytes } = file.data;
    if (new URL(request.url).searchParams.get("size") === "thumbnail") {
      const thumbnail = await profilePictureThumbnail(body, sizeBytes);
      return new Response(thumbnail, {
        headers: { ...privateHeaders, "Content-Type": "image/webp" },
      });
    }
    return new Response(body, {
      headers: { ...privateHeaders, "Content-Type": mimeType },
    });
  } catch {
    return unavailable();
  }
};
