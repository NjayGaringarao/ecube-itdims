"use client";

import { useState, useActionState } from "react";
import { useActor } from "../context/use-actor";
import { canAccessPage } from "../lib/access";
import { signOut } from "../actions/auth";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Popover } from "radix-ui";
import {
  Boxes,
  ArrowLeftRight,
  LayoutDashboard,
  Monitor,
  ScrollText,
  Users,
  MapPin,
  UserRound,
  LogOut,
  Menu,
  Printer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import AppBrand from "./app-brand";

const navigationItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/deployment", label: "Deployment", icon: MapPin },
  { href: "/users", label: "Users", icon: Users },
  { href: "/devices", label: "Devices", icon: Monitor },
  { href: "/bundles", label: "Bundles", icon: Boxes },
  { href: "/borrows", label: "Borrow", icon: ArrowLeftRight },
  { href: "/sticker-printing", label: "Sticker printing", icon: Printer },
  { href: "/me", label: "My profile", icon: UserRound },
  { href: "/system-logs", label: "System logs", icon: ScrollText },
];

export function AppNavigation() {
  const actor = useActor();
  const [logoutState, logoutAction, logoutPending] = useActionState(signOut, {
    error: "",
  });
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const visibleItems = navigationItems.filter(({ href }) =>
    canAccessPage(actor.role, href),
  );
  const activePage = visibleItems.find(
    ({ href }) => pathname === href || pathname.startsWith(`${href}/`),
  );

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <header className="flex min-h-16 shrink-0 items-center gap-4 bg-surface px-4 py-3">
        {activePage && (
          <p className="flex min-w-0 items-center gap-2 text-xl font-semibold">
            <activePage.icon
              aria-hidden
              className="size-6 shrink-0 text-primary"
            />
            <span className="truncate">{activePage.label}</span>
          </p>
        )}
        <Popover.Trigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="ml-auto"
            aria-label="Open navigation"
            title="Navigation"
          >
            <Menu className="size-6" />
          </Button>
        </Popover.Trigger>
      </header>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          aria-label="Application navigation"
          className="z-50 w-56 max-w-[calc(100vw-24px)] flex flex-col gap-4 rounded-sm border border-border bg-background/30 backdrop-blur-xs p-2 shadow-background shadow-lg"
        >
          <AppBrand />
          <nav aria-label="Main navigation" className="flex flex-col gap-1">
            {visibleItems.map(({ href, label, icon: Icon }) => {
              const active = activePage?.href === href;
              return (
                <Button
                  key={href}
                  asChild
                  variant={active ? "secondary" : "ghost"}
                  className="w-full justify-start"
                >
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpen(false)}
                  >
                    <Icon className="size-4" />
                    {label}
                  </Link>
                </Button>
              );
            })}
            <div className="mt-1 border-t border-border pt-1">
              <form action={logoutAction}>
                <Button
                  type="submit"
                  disabled={logoutPending}
                  variant="ghost"
                  className="w-full justify-start"
                >
                  <LogOut className="size-4" />
                  {logoutPending ? "Signing out…" : "Logout"}
                </Button>
                {logoutState.error && (
                  <p role="alert" className="text-sm text-destructive">
                    {logoutState.error}
                  </p>
                )}
              </form>
            </div>
          </nav>
          <Popover.Arrow className="fill-surface" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
