"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Popover } from "radix-ui";
import {
  Boxes,
  LayoutDashboard,
  LayoutGrid,
  Monitor,
  ScrollText,
  Users,
  MapPin,
  UserRound,
  LogOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const navigationItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/deployment", label: "Deployment", icon: MapPin },
  { href: "/users", label: "Users", icon: Users },
  { href: "/devices", label: "Devices", icon: Monitor },
  { href: "/bundles", label: "Bundles", icon: Boxes },
  { href: "/me", label: "My profile", icon: UserRound },
  { href: "/system-logs", label: "System logs", icon: ScrollText },
];

export function AppNavigation() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Open navigation"
          title="Navigation"
        >
          <LayoutGrid className="size-6" />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          aria-label="Application navigation"
          className="z-50 w-56 max-w-[calc(100vw-24px)] rounded-sm border border-border bg-surface p-2 shadow-lg"
        >
          <nav aria-label="Main navigation" className="flex flex-col gap-1">
            {navigationItems.map(({ href, label, icon: Icon }) => {
              const active =
                pathname === href || pathname.startsWith(`${href}/`);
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
              <Button asChild variant="ghost" className="w-full justify-start">
                <Link href="/" onClick={() => setOpen(false)}>
                  <LogOut className="size-4" />
                  Logout
                </Link>
              </Button>
            </div>
          </nav>
          <Popover.Arrow className="fill-surface" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
