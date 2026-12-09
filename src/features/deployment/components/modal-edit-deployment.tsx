"use client";

import { deviceLabel } from "@/features/shared/utils/device-label";
import { X } from "lucide-react";
import { AppDialog } from "@/components/ui/app-dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import FieldView from "@/components/ui/field-view";
import ListItem from "@/components/ui/list-item";
import { AddTile } from "@/components/ui/add-tile";
import { ModalUserPicker } from "@/features/shared/components/modal-user-picker";
import { ModalDevicePicker } from "@/features/shared/components/modal-device-picker";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { UserPictureThumbnail } from "@/features/shared/components/user-picture-thumbnail";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { deviceTypes } from "@/features/devices/constant/devices";
import { deploymentTypes } from "@/features/deployment/constant/deployment";
import type { DeploymentType } from "@/features/deployment/lib/types";
import { useDeployment } from "@/features/deployment/context/use-deployment";

export const ModalEditDeployment = () => {
  const {
    deploymentData,
    isBusy,
    selectedCell,
    selectedDeployment,
    selectedRoomId,
    placementDraft,
    updatePlacementDraft,
    openDeploymentCellEditor,
    closeDeploymentEditor,
    saveDeploymentChanges,
    isRemoveDeploymentDialogOpen,
    setIsRemoveDeploymentDialogOpen,
    removeDeploymentPlacement,
    isUserPickerOpen,
    isDevicePickerOpen,
    setIsUserPickerOpen,
    setIsDevicePickerOpen,
    userPickerSearchQuery,
    devicePickerSearchQuery,
    devicePickerTypeFilter,
    setUserPickerSearchQuery,
    setDevicePickerSearchQuery,
    setDevicePickerTypeFilter,
  } = useDeployment();

  const isModalEditDeploymentVisible =
    selectedCell !== null && placementDraft.deployment_id !== null;

  const users = deploymentData.users.filter((user) =>
    placementDraft.user_ids.includes(user.id),
  );

  const devices = deploymentData.devices.filter((device) =>
    placementDraft.device_ids.includes(device.id),
  );

  const borrowedIn = deploymentData.devices.filter(
    (device) => device.active_borrow?.receiving_bundle_id === placementDraft.id,
  );

  const bundle = deploymentData.bundles.find(
    (item) => item.deployment_id === placementDraft.deployment_id,
  );
  const savedUserIds = deploymentData.userBundles
    .filter((link) => link.bundle_id === bundle?.id)
    .map((link) => link.user_id);
  const savedDeviceIds = deploymentData.devices
    .filter((device) => device.bundle_id === bundle?.id)
    .map((device) => device.id);
  const hasSameIds = (currentIds: string[], savedIds: string[]) =>
    currentIds.length === savedIds.length &&
    currentIds.every((id) => savedIds.includes(id));
  const isDirty =
    !selectedDeployment ||
    !bundle ||
    placementDraft.deploymentName.trim() !== selectedDeployment.name ||
    placementDraft.deploymentType !== selectedDeployment.type ||
    placementDraft.name.trim() !== bundle.name ||
    !hasSameIds(placementDraft.user_ids, savedUserIds) ||
    !hasSameIds(placementDraft.device_ids, savedDeviceIds);

  const availableUsers = deploymentData.users.filter(
    (user) => !placementDraft.user_ids.includes(user.id),
  );

  const availableDevices = deploymentData.devices.filter(
    (device) =>
      !device.active_borrow &&
      ((device.bundle_id === null && device.status === "INVENTORY") ||
        device.bundle_id === placementDraft.id) &&
      !placementDraft.device_ids.includes(device.id),
  );

  return (
    <>
      <AppDialog
        open={isModalEditDeploymentVisible}
        onOpenChange={(isModalEditDeploymentVisible) => {
          if (!isModalEditDeploymentVisible) closeDeploymentEditor();
        }}
        title="Edit deployment"
        variant="floating-medium"
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            saveDeploymentChanges();
          }}
          className="p-4"
        >
          <fieldset disabled={isBusy} className="contents space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Room</Label>
                <Input
                  value={
                    deploymentData.rooms.find(
                      (room) => room.id === selectedRoomId,
                    )?.name ?? "Room"
                  }
                  disabled
                />
              </div>

              <div className="space-y-2">
                <Label>Coordinates</Label>
                <Input
                  value={
                    selectedCell ? `${selectedCell.x}, ${selectedCell.y}` : ""
                  }
                  disabled
                />
              </div>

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
                  value={placementDraft.deploymentName}
                  onChange={(event) =>
                    updatePlacementDraft({ deploymentName: event.target.value })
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
                  value={placementDraft.deploymentType}
                  onChange={(event) =>
                    updatePlacementDraft({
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
                  value={placementDraft.name}
                  onChange={(event) =>
                    updatePlacementDraft({ name: event.target.value })
                  }
                />
              </div>
            </div>
            <section className="space-y-2" aria-label="Bundle users">
              <Label>Users (optional)</Label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {users.map((user) => (
                  <ListItem
                    key={user.id}
                    title={user.name}
                    subtitle={[user.role]}
                    icon={
                      <UserPictureThumbnail
                        key={user.picture_file_id}
                        fileId={user.picture_file_id}
                      />
                    }
                    annotations={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${user.name}`}
                        onClick={() =>
                          updatePlacementDraft({
                            user_ids: placementDraft.user_ids.filter(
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
                  disabled={!availableUsers.length}
                  onClick={() => {
                    setUserPickerSearchQuery("");
                    setIsUserPickerOpen(true);
                  }}
                />
              </div>
            </section>
            <section className="space-y-2" aria-label="Bundle devices">
              <Label>Devices</Label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {devices.map((device) => (
                  <ListItem
                    key={device.id}
                    title={deviceLabel(device)}
                    subtitle={[
                      ...(device.active_borrow
                        ? [
                            `Borrowed Out to ${device.active_borrow.receiving_bundle_name}`,
                          ]
                        : []),
                    ]}
                    icon={<DeviceIcon type={device.type} />}
                    annotations={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${device.id}`}
                        title={
                          device.active_borrow
                            ? "Return this device before removing it"
                            : undefined
                        }
                        disabled={!!device.active_borrow}
                        onClick={() =>
                          updatePlacementDraft({
                            device_ids: placementDraft.device_ids.filter(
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
                  disabled={!availableDevices.length}
                  onClick={() => {
                    setDevicePickerSearchQuery("");
                    setDevicePickerTypeFilter("all");
                    setIsDevicePickerOpen(true);
                  }}
                />
              </div>
            </section>

            {isDirty && (
              <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-4">
                <div className="w-full flex gap-2 justify-end">
                  {isDirty && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        if (selectedCell)
                          openDeploymentCellEditor(selectedCell);
                      }}
                    >
                      Reset
                    </Button>
                  )}
                  {isDirty && !isBusy && (
                    <Button type="submit">Save Changes</Button>
                  )}
                </div>
              </div>
            )}

            {borrowedIn.length > 0 && (
              <section className="space-y-2" aria-label="Borrow In">
                <Label>Borrow In</Label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {borrowedIn.map((device) => (
                    <ListItem
                      key={device.id}
                      title={deviceLabel(device)}
                      subtitle={[
                        `From ${device.active_borrow?.source_bundle_name ?? "unallocated inventory"}`,
                      ]}
                      icon={<DeviceIcon type={device.type} />}
                    />
                  ))}
                </div>
              </section>
            )}

            <div className="pt-2 space-y-2">
              <Label>Other Actions</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => setIsRemoveDeploymentDialogOpen(true)}
                >
                  Remove Deployment
                </Button>
              </div>
            </div>
          </fieldset>
        </form>
        <ModalUserPicker
          open={isUserPickerOpen}
          onOpenChange={setIsUserPickerOpen}
          users={availableUsers}
          query={userPickerSearchQuery}
          onQueryChange={setUserPickerSearchQuery}
          onSelect={(user) => {
            updatePlacementDraft({
              user_ids: [...placementDraft.user_ids, user.id],
              error: "",
            });
            setIsUserPickerOpen(false);
          }}
        />
        <ModalDevicePicker
          open={isDevicePickerOpen}
          onOpenChange={setIsDevicePickerOpen}
          devices={availableDevices}
          query={devicePickerSearchQuery}
          onQueryChange={setDevicePickerSearchQuery}
          types={[...deviceTypes]}
          typeFilter={devicePickerTypeFilter}
          onTypeChange={setDevicePickerTypeFilter}
          onSelect={(device) => {
            updatePlacementDraft({
              device_ids: [...placementDraft.device_ids, device.id],
              error: "",
            });
            setIsDevicePickerOpen(false);
          }}
        />
        <ConfirmDialog
          open={isRemoveDeploymentDialogOpen}
          onOpenChange={setIsRemoveDeploymentDialogOpen}
          title="Remove Deployment?"
          confirmLabel="Continue"
          confirmVariant="destructive"
          isLoading={isBusy}
          description={
            "Remove this bundle from the map while preserving its contents?"
          }
          onConfirm={removeDeploymentPlacement}
        />
      </AppDialog>
    </>
  );
};
