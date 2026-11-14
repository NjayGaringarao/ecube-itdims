export const userRoles = ["EXECUTIVE", "TL", "IT", "AGENT"] as const;
export const userStatuses = ["ACTIVE", "INACTIVE"] as const;

export const roleOptions = [
  { id: "EXECUTIVE", type: "Executive" },
  { id: "TL", type: "Team Leader" },
  { id: "IT", type: "IT" },
  { id: "AGENT", type: "Agent" },
] as const;

