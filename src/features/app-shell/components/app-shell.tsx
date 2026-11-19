import type { ReactNode } from "react";
import { AppBrand } from "./app-brand";
import { AppNavigation } from "./app-navigation";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-background">
      <header className="flex shrink-0 items-center justify-between gap-4 bg-surface px-4 py-2 shadow sm:px-6 sm py-3">
        <AppBrand />
        <AppNavigation />
      </header>
      <div
        data-app-shell-content
        className="relative flex min-h-0 flex-1 flex-col overflow-hidden"
      >
        {children}
      </div>
    </div>
  );
}
