// Access checks may redirect before page rendering.
export const instant = false;
import { Suspense } from "react";
import { Loading } from "@/components/ui/loading";
import { requireManager } from "@/features/app-shell/lib/actor";
import UsersManagement from "@/features/users/components/users-management";
import { UsersProvider } from "@/features/users/context/users-provider";

async function UsersPage() {
  const actor = await requireManager();

  return (
    <UsersProvider key={actor.auth_id}>
      <UsersManagement />
    </UsersProvider>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <UsersPage />
    </Suspense>
  );
}
