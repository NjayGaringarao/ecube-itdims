import UsersManagement from "@/features/users/components/users-management";
import { UsersProvider } from "@/features/users/context/users-provider";

export default function UsersPage() {
  return (
    <UsersProvider>
      <UsersManagement />
    </UsersProvider>
  );
}
