"use client";

import { deviceLabel } from "@/features/shared/utils/device-label";
import { User } from "lucide-react";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import FieldView from "@/components/ui/field-view";
import { Button } from "@/components/ui/button";
import ListItem from "@/components/ui/list-item";
import { useBundles } from "@/features/bundles/context/use-bundles";

export const BundleProfile = () => {
  const { selected, openEdit, requestDelete } = useBundles();

  if (!selected) return null;

  const selectedUsers = selected.users;

  const bundleDevices = selected.devices;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
        <FieldView label="Bundle ID" value={selected.id} />
        <FieldView label="Bundle name" value={selected.name} />
        <FieldView
          label="Deployment"
          value={selected.deployment?.name ?? "Undeployed"}
        />
        <FieldView
          label="Room"
          value={selected.deployment?.room_name ?? "Not assigned"}
        />
        <FieldView
          label="Created at"
          value={new Intl.DateTimeFormat("en-PH", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "Asia/Manila",
          }).format(new Date(selected.created_at))}
        />
        <FieldView
          label="Updated at"
          value={new Intl.DateTimeFormat("en-PH", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "Asia/Manila",
          }).format(new Date(selected.updated_at))}
        />
      </div>
      <section className="space-y-3" aria-label="Bundle users">
        <h3 className="text-sm font-medium">Users (optional)</h3>
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
          {selectedUsers.map((user) => (
            <ListItem
              key={user.id}
              title={user.name}
              subtitle={[user.username]}
              icon={<User className="size-6 text-background" />}
            />
          ))}
          {!selectedUsers.length && (
            <p className="text-sm text-muted-foreground">No users assigned.</p>
          )}
        </div>
      </section>
      <section className="space-y-3" aria-label="Bundle devices">
        <h3 className="text-sm font-medium">Devices</h3>
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
          {[...bundleDevices, ...selected.borrowedIn].map((device) => (
            <ListItem
              key={device.id}
              title={deviceLabel(device)}
              subtitle={[
                device.serial_no ?? "Not specified",
                ...(device.active_borrow
                  ? [device.bundle_id === selected.id
                    ? `Borrowed Out to ${device.active_borrow.receiving_bundle_name}`
                    : `Borrow In from ${device.active_borrow.source_bundle_name ?? "unallocated inventory"}`]
                  : []),
              ]}
              icon={<DeviceIcon type={device.type} />}
            />
          ))}
          {!bundleDevices.length && !selected.borrowedIn.length && (
            <p className="text-sm text-muted-foreground">No devices linked.</p>
          )}
        </div>
      </section>
      <div className="flex flex-wrap gap-2 self-end">
        <Button
          variant="outline"
          onClick={() => {
            openEdit();
          }}
        >
          Edit bundle
        </Button>
        <Button variant="destructive" onClick={requestDelete}>
          Delete bundle
        </Button>
      </div>
    </div>
  );
};
