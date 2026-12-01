"use client";

import { Boxes, RobotArm } from "lucide-react";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import FieldView from "@/components/ui/field-view";
import { AddTile } from "@/components/ui/add-tile";
import { ModalBundlePicker } from "@/features/shared/components/modal-bundle-picker";
import { useDeployment } from "@/features/deployment/context/use-deployment";
import { deploymentTypes } from "@/features/deployment/constant/deployment";
import type { DeploymentType } from "@/features/deployment/lib/types";
import { enumLabel } from "@/features/shared/utils/enum-label";
import ListItemSmall from "@/components/ui/list-item-small";

export const ModalCreateDeployment = () => {
  const {
    deploymentData,
    isBusy,
    selectedCell,
    selectedRoomId,
    placementDraft,
    updatePlacementDraft,
    selectBundleForPlacement,
    isBundlePickerOpen,
    setIsBundlePickerOpen,
    closeDeploymentEditor,
    saveDeploymentChanges,
    bundlePickerSearchQuery,
    setBundlePickerSearchQuery,
  } = useDeployment();

  const isModalCreateDeploymentVisible =
    selectedCell !== null && placementDraft.deployment_id === null;

  const selected = deploymentData.bundles.find(
    (bundle) => bundle.id === placementDraft.id,
  );

  const selectedUsers = deploymentData.users.filter((user) =>
    deploymentData.userBundles.some(
      (link) =>
        link.bundle_id === placementDraft.id && link.user_id === user.id,
    ),
  );

  const selectedDevices = deploymentData.devices.filter(
    (device) => device.bundle_id === placementDraft.id,
  );

  return (
    <AppDialog
      open={isModalCreateDeploymentVisible}
      onOpenChange={(isModalCreateDeploymentVisible) => {
        if (!isModalCreateDeploymentVisible) closeDeploymentEditor();
      }}
      title="Create deployment"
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
            <FieldView
              label="Room"
              value={
                deploymentData.rooms.find((room) => room.id === selectedRoomId)
                  ?.name ?? "Room"
              }
            />
            <FieldView
              label="Coordinates"
              value={selectedCell ? `${selectedCell.x}, ${selectedCell.y}` : ""}
            />
            <div className="space-y-2">
              <Label className="text-foreground/60" htmlFor="placement-name">
                Deployment Name
              </Label>
              <Input
                id="placement-name"
                value={placementDraft.deploymentName}
                required
                maxLength={120}
                onChange={(event) =>
                  updatePlacementDraft({ deploymentName: event.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label className="text-foreground/60" htmlFor="placement-type">
                Type
              </Label>
              <Select
                id="placement-type"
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
          </div>
          <section className="space-y-2" aria-label="Selected bundle details">
            <h3 className="text-sm font-medium">Bundle</h3>
            {selected && (
              <ListItemSmall
                key={selected.id}
                title={selected.name}
                subtitle={[
                  `${selectedUsers.map((user) => user.name).join(", ") || "No users"}`,
                ]}
                annotations={
                  <div className="flex flex-row gap-1 text-foreground/30 text-sm">
                    <RobotArm className="size-5" />
                    {selectedDevices.length}
                  </div>
                }
                icon={<Boxes className="size-6 text-background" />}
                onClick={() => {
                  setBundlePickerSearchQuery("");
                  setIsBundlePickerOpen(true);
                }}
              />
            )}
            <AddTile
              title="Select Bundle"
              description={
                selected
                  ? "Choose a different bundle"
                  : "Choose an undeployed bundle"
              }
              onClick={() => {
                setBundlePickerSearchQuery("");
                setIsBundlePickerOpen(true);
              }}
            />
          </section>
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={closeDeploymentEditor}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!placementDraft.id}>
              Deploy bundle
            </Button>
          </div>
        </fieldset>
      </form>
      <ModalBundlePicker
        open={isBundlePickerOpen}
        onOpenChange={setIsBundlePickerOpen}
        bundles={deploymentData.bundles
          .filter((bundle) => bundle.deployment_id === null)
          .map((bundle) => ({
            ...bundle,
            users: deploymentData.users.filter((user) =>
              deploymentData.userBundles.some(
                (link) =>
                  link.bundle_id === bundle.id && link.user_id === user.id,
              ),
            ),
            devices: deploymentData.devices.filter(
              (device) => device.bundle_id === bundle.id,
            ),
          }))}
        selectedBundleId={placementDraft.id}
        query={bundlePickerSearchQuery}
        onQueryChange={setBundlePickerSearchQuery}
        onSelect={(bundle) => {
          selectBundleForPlacement(bundle.id);
          setIsBundlePickerOpen(false);
        }}
      />
    </AppDialog>
  );
};
