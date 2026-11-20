import "server-only";
import sharp from "sharp";
import { imageMaxPixels } from "@/features/files/lib/server/verify-image";

const thumbnailSize = 112;

export const profilePictureThumbnail = async (
  body: ReadableStream<Uint8Array>,
  sizeBytes: number,
) => {
  const source = Buffer.alloc(sizeBytes);
  let received = 0;
  await body.pipeTo(
    new WritableStream<Uint8Array>({
      write(chunk) {
        if (received + chunk.byteLength > source.byteLength)
          throw new Error("Picture exceeds its saved byte count.");
        source.set(chunk, received);
        received += chunk.byteLength;
      },
    }),
  );
  if (received !== source.byteLength)
    throw new Error("Picture does not match its saved byte count.");

  const thumbnail = await sharp(source, {
    limitInputPixels: imageMaxPixels,
    failOn: "warning",
  })
    .rotate()
    .resize(thumbnailSize, thumbnailSize, { fit: "cover" })
    .webp()
    .toBuffer();
  return new Uint8Array(thumbnail);
};
