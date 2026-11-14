// Access checks may redirect before page rendering.
export const instant = false;
import { Suspense } from "react";
import { requireManager } from "@/features/app-shell/lib/actor";
import UsersManagement from "@/features/users/components/users-management";
import { UsersProvider } from "@/features/users/context/users-provider";

async function UsersPage() {
  await requireManager();

  return (
    <UsersProvider>
      <UsersManagement />
    </UsersProvider>
  );
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <p role="status" className="p-4">
          Loading...
        </p>
      }
    >
      <UsersPage />
    </Suspense>
  );
}
