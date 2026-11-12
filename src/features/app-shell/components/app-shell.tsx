import type { ReactNode } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppBrand } from "./app-brand";
import { AppNavigation } from "./app-navigation";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full min-h-128 flex-col overflow-hidden bg-background">
      <header className="flex h-16 shrink-0 items-center justify-between gap-4 bg-surface px-4 shadow sm:px-6">
        <AppBrand />
        <div className="flex shrink-0 items-center gap-2 sm:gap-4">
          <AppNavigation />
          <Button asChild variant="outline" size="lg">
            <Link href="/" aria-label="Return to sign in" title="Return to sign in">
              <LogOut className="size-6" />
            </Link>
          </Button>
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </div>
  );
}
