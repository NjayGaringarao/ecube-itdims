import type { User } from "./types";
export type UserInput = User & { password: string; operationId: string };
export type UserResult =
  | { ok: true; user: User; selfChanged: boolean }
  | {
      ok: false;
      error: string;
      fields?: Partial<Record<keyof User | "password", string>>;
      partial?: boolean;
      user?: User;
    };
export type UsersQuery = {
  query: string;
  role: string;
  status: string;
  after?: string;
};
export type UsersPage =
  | { ok: true; users: User[]; next: string | null }
  | { ok: false; error: string };
