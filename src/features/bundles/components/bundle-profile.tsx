"use client";

import { useRouter } from "next/navigation";
import { deviceLabel } from "@/features/shared/utils/device-label";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import FieldView from "@/components/ui/field-view";
import { Button } from "@/components/ui/button";
import ListItem from "@/components/ui/list-item";
import { UserPictureThumbnail } from "@/features/shared/components/user-picture-thumbnail";
import { useBundles } from "@/features/bundles/context/use-bundles";
import { BundleDeploymentMap } from "./bundle-deployment-map";
import { Label } from "@/components/ui/label";

export const BundleProfile = () => {
  const router = useRouter();
  const { selected, openEdit, requestDelete } = useBundles();

  if (!selected) return null;

  const selectedUsers = selected.users;

  const bundleDevices = selected.devices;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
        <FieldView label="Bundle name" value={selected.name} />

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

      <BundleDeploymentMap bundleId={selected.id} title={selected.name} />

      <section className="space-y-3" aria-label="Bundle users">
        <Label>Users (optional)</Label>
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
          {selectedUsers.map((user) => (
            <ListItem
              key={user.id}
              title={user.name}
              subtitle={[user.username]}
              icon={
                <UserPictureThumbnail
                  key={user.picture_file_id}
                  fileId={user.picture_file_id}
                />
              }
              onClick={() =>
                router.push(
                  `/users?selected_id=${encodeURIComponent(user.id)}`,
                )
              }
            />
          ))}
          {!selectedUsers.length && (
            <p className="text-sm text-muted-foreground">No users assigned.</p>
          )}
        </div>
      </section>
      <section className="space-y-3" aria-label="Bundle devices">
        <Label>Devices</Label>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3">
          {[...bundleDevices, ...selected.borrowedIn].map((device) => (
            <ListItem
              key={device.id}
              title={deviceLabel(device)}
              subtitle={[
                device.serial_no ?? null,
                ...(device.active_borrow
                  ? [
                      device.bundle_id === selected.id
                        ? `Borrowed Out to ${device.active_borrow.receiving_bundle_name}`
                        : `Borrow In from ${device.active_borrow.source_bundle_name ?? "unallocated inventory"}`,
                    ]
                  : []),
              ]}
              icon={<DeviceIcon type={device.type} />}
              onClick={() =>
                router.push(
                  `/devices?selected_id=${encodeURIComponent(device.id)}`,
                )
              }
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
