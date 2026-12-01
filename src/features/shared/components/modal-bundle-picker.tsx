"use client";

import { Boxes, RobotArm } from "lucide-react";
import { AppDialog } from "@/components/ui/app-dialog";
import { Input } from "@/components/ui/input";
import ListItem from "@/components/ui/list-item";

type PickerBundle = {
  id: string;
  name: string;
  users?: { name: string }[];
  devices?: { id: string }[];
};
type Props<T> = {
  open: boolean;
  onOpenChange: (isOpen: boolean) => void;
  bundles: T[];
  selectedBundleId?: string;
  title?: string;
  emptyMessage?: string;
  searchPlaceholder?: string;
  filterLocally?: boolean;
  query: string;
  onQueryChange: (query: string) => void;
  onSelect: (bundle: T) => void;
};

export function ModalBundlePicker<T extends PickerBundle>({
  open: isModalBundlePickerVisible,
  onOpenChange,
  bundles,
  selectedBundleId,
  title = "Select Bundle",
  emptyMessage = "No undeployed bundles match your search. Create a bundle in Bundles first if needed.",
  searchPlaceholder = "Search by bundle name or ID",
  filterLocally = true,
  query,
  onQueryChange,
  onSelect,
}: Props<T>) {
  const search = query.trim().toLowerCase();
  const filtered = filterLocally
    ? bundles.filter((bundle) =>
        `${bundle.id} ${bundle.name}`.toLowerCase().includes(search),
      )
    : bundles;

  return (
    <AppDialog
      open={isModalBundlePickerVisible}
      onOpenChange={onOpenChange}
      title={title}
      variant="floating-medium"
    >
      <div className="space-y-4 p-4">
        <Input
          id="bundle-picker-search"
          aria-label="Search bundles"
          placeholder={searchPlaceholder}
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
        />

        <div className="grid grid-cols-1 gap-x-3 gap-y-0.5 sm:grid-cols-2">
          {filtered.map((bundle) => (
            <ListItem
              key={bundle.id}
              title={bundle.name}
              subtitle={
                bundle.users
                  ? [
                      bundle.users.map((user) => user.name).join(", ") ||
                        "No users",
                    ]
                  : [bundle.id]
              }
              annotations={
                bundle.devices && (
                  <div
                    className="flex flex-row text-sm items-center gap-1 text-muted-foreground"
                    aria-label={`${bundle.devices.length} devices`}
                  >
                    <RobotArm className="size-4 " />
                    {bundle.devices.length}
                  </div>
                )
              }
              icon={<Boxes className="size-6 text-background" />}
              listType="modal"
              isSelected={selectedBundleId === bundle.id}
              onClick={() => onSelect(bundle)}
            />
          ))}
        </div>
        {!filtered.length && (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {emptyMessage}
          </p>
        )}
      </div>
    </AppDialog>
  );
}
