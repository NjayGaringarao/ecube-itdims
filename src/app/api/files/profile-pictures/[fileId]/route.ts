import { getActor } from "@/features/app-shell/lib/actor";
import { streamFile } from "@/features/files/lib/server/stream-file";
import { profilePicturePolicy } from "@/features/me/lib/server/picture-policy";

export const GET = async (
  _request: Request,
  context: RouteContext<"/api/files/profile-pictures/[fileId]">,
) => {
  const { fileId } = await context.params;
  try {
    const actor = await getActor();
    if (!actor) return new Response(null, { status: 401 });
    if (actor.picture_file_id !== fileId)
      return new Response(null, { status: 404 });

    const file = await streamFile(fileId, actor, profilePicturePolicy);
    if (!file.ok) return new Response(null, { status: 404 });

    return new Response(file.data.body, {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": file.data.mimeType,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
};
