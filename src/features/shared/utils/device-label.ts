// Keep asset identity visible when optional manufacturer details are unknown.
export function deviceLabel(device: {
  id: string;
  brand: string | null;
  model: string | null;
}) {
  return [device.id, device.brand, device.model].filter(Boolean).join(" ");
}
