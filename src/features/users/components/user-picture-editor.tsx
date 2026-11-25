"use client";

import { Button } from "@/components/ui/button";
import { ProfilePicture } from "@/features/shared/components/profile-picture";
import { profilePictureUrl } from "@/features/shared/lib/profile-picture";
import { useUsers } from "../context/use-users";

export function UserPictureEditor() {
  const {
    selected,
    isPending,
    pictureDraft,
    pictureProgress,
    choosePicture,
    cancelPicture,
    savePicture,
    reloadPicture,
  } = useUsers();
  if (!selected) return null;
  const fileId = selected.picture_file_id;
  const saved = fileId ? profilePictureUrl(fileId) : null;
  const preview = pictureDraft?.isReloadRequired
    ? saved
    : pictureDraft?.file ?? saved;

  return (
    <form
      aria-label="Profile picture"
      className="flex flex-col items-center gap-3 md:items-start"
      onSubmit={(event) => {
        event.preventDefault();
        void savePicture();
      }}
    >
      <ProfilePicture
        src={preview}
        alt={`Profile picture for ${selected.name}`}
        progress={pictureProgress}
        editor={{
          label: fileId ? "Change picture" : "Add picture",
          inputLabel: "Choose profile picture",
          disabled: isPending || pictureDraft?.isReloadRequired,
          choosePicture,
        }}
      />
      {pictureDraft?.error && (
        <p role="alert" className="text-sm text-destructive">
          {pictureDraft.error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2 justify-end w-full border-t border-border pt-4 ">
        {pictureDraft?.isReloadRequired ? (
          <Button type="button" size="sm" disabled={isPending} onClick={() => void reloadPicture()}>
            Reload picture
          </Button>
        ) : (
          <Button type="submit" size="sm" disabled={isPending || !pictureDraft?.file}>
            Save picture
          </Button>
        )}
        {pictureDraft && (!pictureDraft.isReloadRequired || pictureDraft.file) && (
          <Button type="button" size="sm" variant="ghost" disabled={isPending} onClick={cancelPicture}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
