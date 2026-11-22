import type { StickerLabel } from "./types";

export function stickerLabelWarnings(sticker: StickerLabel): string[] {
  const warnings: string[] = [];
  const bundleLimit = sticker.template === "SURFACE" ? 13 : 14;
  if (sticker.bundle_name.length > bundleLimit)
    warnings.push("The bundle name may not fit on the sticker.");
  if ((sticker.user_label?.length ?? 0) > 20)
    warnings.push("The assigned-user label may not fit on the sticker.");
  if (sticker.device_id.length > 11)
    warnings.push("The device ID may not fit on the sticker.");
  return warnings;
}
