import sharp from "sharp";

export const imageMaxPixels = 40_000_000;

// Decode the full image, not only its header; cap total pixels to bound decompression work.
export const verifyImage = async (
  bytes: Buffer,
  mime: string,
  maxBytes: number,
) => {
  if (!bytes.length || bytes.length > maxBytes)
    throw new Error(
      `Choose an image no larger than ${maxBytes / (1024 * 1024)} MiB.`,
    );

  const expected = {
    "image/jpeg": "jpeg",
    "image/png": "png",
    "image/webp": "webp",
  }[mime];

  if (!expected) throw new Error("Choose a JPEG, PNG, or WebP image.");

  try {
    const image = sharp(bytes, {
      animated: true,
      limitInputPixels: imageMaxPixels,
      failOn: "warning",
    });
    
    const metadata = await image.metadata();
    
    if (metadata.format !== expected || !metadata.width || !metadata.height)
      throw new Error("Invalid image format");
    
    await image.raw().toBuffer();
    
    return { mime_type: mime, size_bytes: bytes.length };
  
  } catch {
    throw new Error(
      "The image is corrupt, has a mismatched format, or exceeds the decoder's 40-million-pixel limit.",
    );
  }
};
