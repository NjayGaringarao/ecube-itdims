import type { userRoles, userStatuses } from "@/features/users/constant/users";

export type RoleEnum = (typeof userRoles)[number];
export type UserStatusEnum = (typeof userStatuses)[number];
export type User = { id: string; name: string; username: string; role: RoleEnum; status: UserStatusEnum };
export type UserProfileRecord = User & { picture_file_id: string | null };
// A display option, not a ROLE database entity.
export type Role = { id: RoleEnum; type: string };
