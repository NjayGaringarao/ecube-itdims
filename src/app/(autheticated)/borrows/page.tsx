import { Suspense } from "react";
import { Loading } from "@/components/ui/loading";
import { requireManager } from "@/features/app-shell/lib/actor";
import { searchActiveBorrow } from "@/features/borrows/actions/search-active-borrow";
import { BorrowManagement } from "@/features/borrows/components/borrow-management";
import { BorrowProvider } from "@/features/borrows/context/borrow-provider";

export const instant = false;

async function BorrowPage() {
  await requireManager();
  const initial = await searchActiveBorrow();
  return (
    <BorrowProvider initial={initial}>
      <BorrowManagement />
    </BorrowProvider>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Loading label="Loading borrowing details" />}>
      <BorrowPage />
    </Suspense>
  );
}
