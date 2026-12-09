export const deviceTypes = [
  "MACHINE",
  "KEYBOARD",
  "MOUSE",
  "HEADSET",
  "WEBCAM",
  "ROUTER",
  "SWITCH",
  "FIREWALL",
  "LOAD_BALANCER",
  "CHAIR",
  "NETWORK_CABINET",
  "PSU",
] as const;
export const conditionTypes = ["NEW", "GOOD", "FAIR", "POOR"] as const;
export const deviceStatuses = [
  "INVENTORY",
  "FOR_DISPOSAL",
  "DISPOSED",
] as const;
export const deviceRemarksMaxLength = 1000;
