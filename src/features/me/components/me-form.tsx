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
import type { PictureSaveProgress } from "../lib/types";

const progressLabels: Record<PictureSaveProgress["phase"], string> = {
  preparing: "Preparing picture upload.",
  uploading: "Uploading picture.",
  confirming: "Confirming picture upload.",
  saving: "Verifying the picture and saving the profile.",
};

const PictureProgress = ({ progress }: { progress: PictureSaveProgress }) => {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const determinate = progress.phase === "uploading";
  const transferred = progress.phase === "confirming";
  const percent = progress.percent ?? 0;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-sm bg-black/50 text-white">
      <div
        role="progressbar"
        aria-label="Profile picture upload progress"
        aria-valuemin={determinate || transferred ? 0 : undefined}
        aria-valuemax={determinate || transferred ? 100 : undefined}
        aria-valuenow={determinate || transferred ? percent : undefined}
        className="relative size-28"
      >
        <svg aria-hidden="true" viewBox="0 0 100 100" className="size-full -rotate-90">
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="7"
            className="opacity-25"
          />
          {(determinate || transferred) && (
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - percent / 100)}
            />
          )}
          {!determinate && (
            <circle
              cx="50"
              cy="50"
              r={transferred ? 32 : radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={transferred ? "48 154" : "66 198"}
              className="origin-center animate-spin"
            />
          )}
        </svg>
        {(determinate || transferred) && (
          <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-sm font-semibold">
            {percent}%
          </span>
        )}
      </div>
      <span className="sr-only" aria-live="polite">
        {progressLabels[progress.phase]}
      </span>
    </div>
  );
};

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
    pictureSaveProgress,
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
            <div className="relative self-center md:self-start">
              <Picture
                src={pictureSource}
                alt={pictureName}
                size="xl"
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
              {pictureSaveProgress && (
                <PictureProgress progress={pictureSaveProgress} />
              )}
            </div>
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
