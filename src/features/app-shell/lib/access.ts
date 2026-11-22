import type { RoleEnum } from "@/features/users/lib/types";

export const managementRoles: readonly RoleEnum[] = ["IT", "EXECUTIVE"];

export function canManage(role: RoleEnum) {
  return managementRoles.includes(role);
}

export function canAccessPage(role: RoleEnum, path: string) {
  if (
    ["/dashboard", "/me"].some(
      (route) => path === route || path.startsWith(`${route}/`),
    )
  )
    return true;
  return (
    canManage(role) &&
    ["/users", "/devices", "/bundles", "/borrows", "/deployment", "/sticker-printing", "/system-logs"].some(
      (route) => path === route || path.startsWith(`${route}/`),
    )
  );
}
