import { uploadReservedFile } from "@/features/files/lib/server/upload-stream";
import { profilePicturePolicy } from "@/features/shared/lib/server/profile-picture-policy";

export const PUT = async (
  request: Request,
  context: RouteContext<"/api/files/profile-pictures/uploads/[uploadId]">,
) => {
  const { uploadId } = await context.params;
  try {
    const result = await uploadReservedFile(
      request,
      uploadId,
      profilePicturePolicy,
    );
    if (!result.ok)
      return Response.json(
        { error: result.error },
        { status: result.status },
      );
    return new Response(null, { status: 204 });
  } catch {
    return Response.json(
      { error: "The file upload could not be completed." },
      { status: 500 },
    );
  }
};
