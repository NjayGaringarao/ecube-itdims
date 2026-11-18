"use client";
import { useRef } from "react";
import { Upload, Trash2, CircleUserRound } from "lucide-react";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMe } from "../context/use-me";
import { Picture } from "@/components/ui/picture";
import { roleOptions } from "@/features/users/constant/users";
export const MeForm = () => {
  const {
    profile,
    draft,
    dirty,
    pending,
    loading,
    ready,
    pictureSource,
    pictureName,
    pictureExists,
    removePicture,
    profileRecovery,
    recoverAudit,
    profileNeedsReload,
    updateDraft,
    choosePicture,
    reset,
    save,
  } = useMe();
  const pictureInputRef = useRef<HTMLInputElement>(null);
  return (
    <form
      aria-label="Profile"
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      onReset={() => {
        reset();
      }}
    >
      <fieldset disabled={pending || loading || !ready} className="contents">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col items-center gap-2 md:items-start w-full">
            <input
              ref={pictureInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              aria-label="Choose picture"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) choosePicture(file);
                event.target.value = "";
              }}
            />
            <Picture
              src={pictureSource}
              alt={pictureName}
              size="xl"
              className="self-center md:self-start"
              fallback={
                <CircleUserRound className="size-1/2 text-muted-foreground" />
              }
              options={
                <div className="flex flex-col gap-1">
                  <Popover.Close asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      className="w-full justify-start"
                      disabled={pending || loading || !ready}
                      onClick={() => pictureInputRef.current?.click()}
                    >
                      <Upload className="size-4" />
                      {pictureExists ? "Change picture" : "Upload picture"}
                    </Button>
                  </Popover.Close>
                  {pictureExists && (
                    <Popover.Close asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        className="w-full justify-start"
                      disabled={pending || loading || !ready}
                        onClick={removePicture}
                      >
                        <Trash2 className="size-4" />
                        Remove picture
                      </Button>
                    </Popover.Close>
                  )}
                </div>
              }
            />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="me-id">User ID</Label>
            <Input id="me-id" value={profile.id} disabled />
          </div>
          <div className="space-y-2">
            <Label htmlFor="me-role">Role</Label>
            <Input
              id="me-role"
              value={
                roleOptions.find((role) => role.id === profile.role)?.type ??
                profile.role
              }
              disabled
            />
          </div>
          <div className="space-y-2 2xl:col-span-2">
            <Label htmlFor="me-name">Full Name</Label>
            <Input
              id="me-name"
              placeholder="Juan A. Dela Cruz"
              value={draft.name}
              onChange={(event) => updateDraft({ name: event.target.value })}
              required
              maxLength={120}
              autoComplete="name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="me-username">Username</Label>
            <Input
              id="me-username"
              placeholder="jdelacruz"
              value={draft.username}
              onChange={(event) =>
                updateDraft({ username: event.target.value })
              }
              required
              maxLength={64}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
            />
          </div>
        </div>
        {dirty && (
          <div className="mt-auto flex justify-end gap-2 border-t border-border pt-4">
            <Button type="reset" variant="outline">
              Reset
            </Button>
            <Button
              type="submit"
              disabled={pending || !!profileRecovery || profileNeedsReload}
            >
              Save
            </Button>
          </div>
        )}
      </fieldset>
      {profileRecovery && (
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => void recoverAudit("profile")}
        >
          Finish saving profile
        </Button>
      )}
    </form>
  );
};
