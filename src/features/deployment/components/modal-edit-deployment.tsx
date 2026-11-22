"use client";

import { deviceLabel } from "@/features/shared/utils/device-label";
import { User, X } from "lucide-react";
import { AppDialog } from "@/components/ui/app-dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import FieldView from "@/components/ui/field-view";
import ListItemSmall from "@/components/ui/list-item-small";
import { AddTile } from "@/components/ui/add-tile";
import { ModalUserPicker } from "@/features/shared/components/modal-user-picker";
import { ModalDevicePicker } from "@/features/shared/components/modal-device-picker";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { deviceTypes } from "@/features/devices/constant/devices";
import { deploymentTypes } from "@/features/deployment/constant/deployment";
import type { DeploymentType } from "@/features/deployment/lib/types";
import { useDeployment } from "@/features/deployment/context/use-deployment";

export const ModalEditDeployment = () => {
  const {
    state,
    isPending,
    cell,
    roomId,
    draft,
    updateDraft,
    close,
    save,
    isModalRemoveDeploymentVisible,
    setIsModalRemoveDeploymentVisible,
    remove,
    isModalUserPickerVisible,
    isModalDevicePickerVisible,
    setIsModalUserPickerVisible,
    setIsModalDevicePickerVisible,
    userQuery,
    deviceQuery,
    deviceType,
    setUserQuery,
    setDeviceQuery,
    setDeviceType,
  } = useDeployment();

  const isModalEditDeploymentVisible =
    cell !== null && draft.deployment_id !== null;

  const users = state.users.filter((user) => draft.user_ids.includes(user.id));

  const devices = state.devices.filter((device) =>
    draft.device_ids.includes(device.id),
  );

  const borrowedIn = state.devices.filter(
    (device) => device.active_borrow?.receiving_bundle_id === draft.id,
  );

  const availableUsers = state.users.filter(
    (user) => !draft.user_ids.includes(user.id),
  );

  const availableDevices = state.devices.filter(
    (device) =>
      !device.active_borrow &&
      ((device.bundle_id === null && device.status === "INVENTORY") || device.bundle_id === draft.id) &&
      !draft.device_ids.includes(device.id),
  );

  return (
    <>
      <AppDialog
        open={isModalEditDeploymentVisible}
        onOpenChange={(isModalEditDeploymentVisible) => {
          if (!isModalEditDeploymentVisible) close();
        }}
        title="Edit deployment"
        variant="floating-medium"
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
          className="p-4"
        >
          <fieldset disabled={isPending} className="contents space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <FieldView
                label="Room"
                value={
                  state.rooms.find((room) => room.id === roomId)?.name ?? "Room"
                }
              />
              <FieldView
                label="Coordinates"
                value={cell ? `${cell.x}, ${cell.y}` : ""}
              />
              <div className="space-y-2">
                <Label
                  className="text-foreground/60"
                  htmlFor="edit-placement-name"
                >
                  Deployment name
                </Label>
                <Input
                  id="edit-placement-name"
                  required
                  maxLength={120}
                  value={draft.deploymentName}
                  onChange={(event) =>
                    updateDraft({ deploymentName: event.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label
                  className="text-foreground/60"
                  htmlFor="edit-placement-type"
                >
                  Type
                </Label>
                <Select
                  id="edit-placement-type"
                  value={draft.deploymentType}
                  onChange={(event) =>
                    updateDraft({
                      deploymentType: event.target.value as DeploymentType,
                    })
                  }
                >
                  {deploymentTypes.map((value) => (
                    <option key={value} value={value}>
                      {enumLabel(value)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label
                  className="text-foreground/60"
                  htmlFor="edit-bundle-name"
                >
                  Bundle name
                </Label>
                <Input
                  id="edit-bundle-name"
                  required
                  maxLength={120}
                  value={draft.name}
                  onChange={(event) =>
                    updateDraft({ name: event.target.value })
                  }
                />
              </div>
            </div>
            <section className="space-y-2" aria-label="Bundle users">
              <Label>Users (optional)</Label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {users.map((user) => (
                  <ListItemSmall
                    key={user.id}
                    title={user.name}
                    subtitle={[user.username]}
                    icon={<User className="size-6 text-background" />}
                    annotations={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${user.name}`}
                        onClick={() =>
                          updateDraft({
                            user_ids: draft.user_ids.filter(
                              (id) => id !== user.id,
                            ),
                          })
                        }
                      >
                        <X />
                      </Button>
                    }
                  />
                ))}
                <AddTile
                  title="Add user"
                  description="Choose users"
                  disabled={!availableUsers.length}
                  onClick={() => {
                    setUserQuery("");
                    setIsModalUserPickerVisible(true);
                  }}
                />
              </div>
            </section>
            <section className="space-y-2" aria-label="Bundle devices">
              <Label>Devices</Label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {devices.map((device) => (
                  <ListItemSmall
                    key={device.id}
                    title={deviceLabel(device)}
                    subtitle={[
                      device.serial_no ?? "Not specified",
                      ...(device.active_borrow ? [`Borrowed Out to ${device.active_borrow.receiving_bundle_name}`] : []),
                    ]}
                    icon={<DeviceIcon type={device.type} />}
                    annotations={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${device.id}`}
                        title={device.active_borrow ? "Return this device before removing it" : undefined}
                        disabled={!!device.active_borrow}
                        onClick={() =>
                          updateDraft({
                            device_ids: draft.device_ids.filter(
                              (id) => id !== device.id,
                            ),
                          })
                        }
                      >
                        <X />
                      </Button>
                    }
                  />
                ))}
                <AddTile
                  title="Add device"
                  description="Choose from inventory"
                  disabled={!availableDevices.length}
                  onClick={() => {
                    setDeviceQuery("");
                    setDeviceType("all");
                    setIsModalDevicePickerVisible(true);
                  }}
                />
              </div>
            </section>
            {borrowedIn.length > 0 && (
              <section className="space-y-2" aria-label="Borrow In">
                <Label>Borrow In</Label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {borrowedIn.map((device) => (
                    <ListItemSmall
                      key={device.id}
                      title={deviceLabel(device)}
                      subtitle={[`From ${device.active_borrow?.source_bundle_name ?? "unallocated inventory"}`]}
                      icon={<DeviceIcon type={device.type} />}
                    />
                  ))}
                </div>
              </section>
            )}
            <Button
              type="button"
              variant="outline"
              className="w-full border-destructive  bg-background"
              onClick={() => setIsModalRemoveDeploymentVisible(true)}
            >
              Remove from Map
            </Button>
            <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-4">
              <div className="w-full flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={close}>
                  Cancel
                </Button>
                <Button type="submit">Save changes</Button>
              </div>
            </div>
          </fieldset>
        </form>
        <ModalUserPicker
          open={isModalUserPickerVisible}
          onOpenChange={setIsModalUserPickerVisible}
          users={availableUsers}
          query={userQuery}
          onQueryChange={setUserQuery}
          onSelect={(user) => {
            updateDraft({ user_ids: [...draft.user_ids, user.id], error: "" });
            setIsModalUserPickerVisible(false);
          }}
        />
        <ModalDevicePicker
          open={isModalDevicePickerVisible}
          onOpenChange={setIsModalDevicePickerVisible}
          devices={availableDevices}
          query={deviceQuery}
          onQueryChange={setDeviceQuery}
          types={[...deviceTypes]}
          typeFilter={deviceType}
          onTypeChange={setDeviceType}
          onSelect={(device) => {
            updateDraft({
              device_ids: [...draft.device_ids, device.id],
              error: "",
            });
            setIsModalDevicePickerVisible(false);
          }}
        />
        <ConfirmDialog
          open={isModalRemoveDeploymentVisible}
          onOpenChange={setIsModalRemoveDeploymentVisible}
          title="Remove Deployment?"
          confirmLabel="Continue"
          confirmVariant="destructive"
          isLoading={isPending}
          description={
            "Remove this bundle from the map while preserving its contents?"
          }
          onConfirm={remove}
        />
      </AppDialog>
    </>
  );
};
