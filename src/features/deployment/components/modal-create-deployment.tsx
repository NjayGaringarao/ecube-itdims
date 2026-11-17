"use client";

import { Boxes, RobotArm } from "lucide-react";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import FieldView from "@/components/ui/field-view";
import ListItem from "@/components/ui/list-item";
import { AddTile } from "@/components/ui/add-tile";
import { ModalBundlePicker } from "@/features/shared/components/modal-bundle-picker";
import { useDeployment } from "@/features/deployment/context/use-deployment";
import { deploymentTypes } from "@/features/deployment/constant/deployment";
import type { DeploymentType } from "@/features/deployment/lib/types";
import { enumLabel } from "@/features/shared/utils/enum-label";

export const ModalCreateDeployment = () => {
  const {
    state,
    pending,
    cell,
    roomId,
    draft,
    updateDraft,
    chooseBundle,
    isModalBundlePickerVisible,
    setIsModalBundlePickerVisible,
    close,
    save,
    bundleQuery,
    setBundleQuery,
  } = useDeployment();

  const isModalCreateDeploymentVisible =
    cell !== null && draft.deployment_id === null;

  const selected = state.bundles.find((bundle) => bundle.id === draft.id);

  const selectedUsers = state.users.filter((user) =>
    state.userBundles.some(
      (link) => link.bundle_id === draft.id && link.user_id === user.id,
    ),
  );

  const selectedDevices = state.devices.filter(
    (device) => device.bundle_id === draft.id,
  );

  return (
    <AppDialog
      open={isModalCreateDeploymentVisible}
      onOpenChange={(isModalCreateDeploymentVisible) => {
        if (!isModalCreateDeploymentVisible) close();
      }}
      title="Create deployment"
      variant="floating-medium"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
        className="space-y-5 p-4"
      >
        <fieldset disabled={pending} className="contents">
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
              <Label className="text-foreground/60" htmlFor="placement-name">
                Deployment Name
              </Label>
              <Input
                id="placement-name"
                value={draft.deploymentName}
                required
                maxLength={120}
                onChange={(event) =>
                  updateDraft({ deploymentName: event.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label className="text-foreground/60" htmlFor="placement-type">
                Type
              </Label>
              <Select
                id="placement-type"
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
          </div>
          <section className="space-y-3" aria-label="Selected bundle details">
            <h3 className="text-sm font-medium">Bundle</h3>
            {selected && (
              <ListItem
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
                  setBundleQuery("");
                  setIsModalBundlePickerVisible(true);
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
                setBundleQuery("");
                setIsModalBundlePickerVisible(true);
              }}
            />
          </section>
          {draft.error && (
            <p role="alert" className="text-sm text-destructive">
              {draft.error}
            </p>
          )}
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={!draft.id}>
              Deploy bundle
            </Button>
          </div>
        </fieldset>
      </form>
      <ModalBundlePicker
        open={isModalBundlePickerVisible}
        onOpenChange={setIsModalBundlePickerVisible}
        bundles={state.bundles
          .filter((bundle) => bundle.deployment_id === null)
          .map((bundle) => ({
            ...bundle,
            users: state.users.filter((user) =>
              state.userBundles.some(
                (link) =>
                  link.bundle_id === bundle.id && link.user_id === user.id,
              ),
            ),
            devices: state.devices.filter(
              (device) => device.bundle_id === bundle.id,
            ),
          }))}
        selectedBundleId={draft.id}
        query={bundleQuery}
        onQueryChange={setBundleQuery}
        onSelect={(bundle) => {
          chooseBundle(bundle.id);
          setIsModalBundlePickerVisible(false);
        }}
      />
    </AppDialog>
  );
};
