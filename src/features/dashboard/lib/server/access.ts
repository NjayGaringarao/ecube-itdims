import "server-only";
import type { DashboardFailure } from "../contracts";

export const dashboardFailure = (code?: string): DashboardFailure =>
  code === "42501" || code === "access"
    ? {
        ok: false,
        code: "access",
        error: "Your dashboard access changed. Reloading your account.",
      }
    : code === "role-changed"
      ? {
          ok: false,
          code: "role-changed",
          error: "Reloading the dashboard for your role.",
        }
      : ["22023", "22P02", "invalid"].includes(code ?? "")
        ? {
            ok: false,
            code: "invalid",
            error: "Invalid dashboard search or cursor.",
          }
        : {
            ok: false,
            code: "read",
            error:
              "Unable to load dashboard data. Refocus the page to try again.",
          };
