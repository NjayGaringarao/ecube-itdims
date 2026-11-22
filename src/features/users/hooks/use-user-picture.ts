"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { useActor } from "@/features/app-shell/context/use-actor";
import { uploadFile } from "@/features/files/lib/upload-file";
import {
  pictureMaxBytes,
  pictureMimeTypes,
  pictureUploadProgress,
  type PictureSaveProgress,
} from "@/features/shared/lib/profile-picture";
import { createId } from "@/utils/create-id";
import { getUser } from "../actions/get-user";
import { prepareUserPicture } from "../actions/prepare-user-picture";
import { replaceUserPicture } from "../actions/replace-user-picture";
import type { UserPictureDraft } from "../context/users-context";
import type { UserProfileRecord } from "../lib/types";

type Props = {
  target: UserProfileRecord | null;
  isBusyRef: RefObject<boolean>;
  setIsPending: (isPending: boolean) => void;
  onPictureChange: (targetId: string, fileId: string | null) => void;
};

export function useUserPicture({
  target,
  isBusyRef,
  setIsPending,
  onPictureChange,
}: Props) {
  const { auth_id: authId } = useActor();
  const [pictureDraft, setPictureDraft] = useState<UserPictureDraft | null>(null);
  const [pictureProgress, setPictureProgress] =
    useState<PictureSaveProgress | null>(null);
  const pictureTransfer = useRef<AbortController | null>(null);

  useEffect(() => () => pictureTransfer.current?.abort(), []);

  function choosePicture(file: File) {
    if (isBusyRef.current || !target || pictureDraft?.isReloadRequired) return;
    const isValid =
      pictureMimeTypes.some((type) => type === file.type) &&
      file.size > 0 &&
      file.size <= pictureMaxBytes;
    setPictureDraft({
      file: isValid ? file : null,
      originalPictureId: target.picture_file_id ?? null,
      error: isValid ? "" : "Choose a JPEG, PNG, or WebP picture up to 20 MiB.",
    });
  }

  async function savePicture() {
    if (
      isBusyRef.current ||
      !target ||
      !pictureDraft?.file ||
      pictureDraft.isReloadRequired
    )
      return;

    const targetId = target.id;
    const { file, originalPictureId } = pictureDraft;
    const controller = new AbortController();
    const { signal } = controller;
    pictureTransfer.current = controller;
    isBusyRef.current = true;
    setIsPending(true);
    setPictureDraft({ file, originalPictureId, error: "" });
    setPictureProgress({ phase: "preparing", percent: null });
    let uploadedId: string | undefined;
    const reportFailure = (error: string, isReloadRequired?: boolean) => {
      setPictureDraft({
        file,
        originalPictureId,
        error,
        isReloadRequired,
        uploadedId,
      });
    };

    try {
      const prepared = await prepareUserPicture(targetId, {
        name: file.name,
        type: file.type,
        size: file.size,
        expectedAuthId: authId,
      });
      if (signal.aborted) return;
      if (!prepared.ok) {
        reportFailure(prepared.error, prepared.reloadRequired);
        return;
      }

      setPictureProgress({ phase: "uploading", percent: 0 });
      const uploaded = await uploadFile(
        prepared.data,
        file,
        ({ loaded, total }) => {
          if (!signal.aborted)
            setPictureProgress(pictureUploadProgress(loaded, total ?? file.size));
        },
        signal,
      );
      if (signal.aborted) return;
      if (!uploaded.ok) {
        reportFailure(uploaded.error);
        return;
      }

      uploadedId = uploaded.data;
      setPictureProgress({ phase: "saving", percent: null });
      const result = await replaceUserPicture({
        targetId,
        uploadId: uploadedId,
        originalPictureId,
        expectedAuthId: authId,
        operationId: createId(),
      });
      if (signal.aborted) return;
      if (result.ok) {
        onPictureChange(targetId, result.pictureFileId);
        setPictureDraft(null);
      } else {
        reportFailure(result.error, result.reloadRequired);
      }
    } catch {
      if (!signal.aborted)
        reportFailure(
          uploadedId
            ? "The picture save could not be confirmed. Reload the picture before retrying."
            : "Unable to upload the picture. Please retry.",
          !!uploadedId,
        );
    } finally {
      pictureTransfer.current = null;
      isBusyRef.current = false;
      if (!signal.aborted) {
        setIsPending(false);
        setPictureProgress(null);
      }
    }
  }

  async function reloadPicture() {
    if (isBusyRef.current || !target || !pictureDraft?.isReloadRequired) return;
    isBusyRef.current = true;
    setIsPending(true);
    const targetId = target.id;
    try {
      const result = await getUser(targetId);
      if (!result.ok) {
        setPictureDraft({ ...pictureDraft, error: result.error });
        return;
      }
      const fileId = result.user.picture_file_id ?? null;
      onPictureChange(targetId, fileId);
      setPictureDraft(
        !pictureDraft.file || fileId === pictureDraft.uploadedId
          ? null
          : { file: pictureDraft.file, originalPictureId: fileId, error: "" },
      );
    } catch {
      setPictureDraft({
        ...pictureDraft,
        error: "Unable to reload the picture. Please retry.",
      });
    } finally {
      isBusyRef.current = false;
      setIsPending(false);
    }
  }

  return {
    pictureDraft,
    pictureProgress,
    choosePicture,
    cancelPicture: () => {
      if (isBusyRef.current) return;
      setPictureDraft((current) =>
        current?.isReloadRequired ? { ...current, file: null } : null,
      );
    },
    savePicture,
    reloadPicture,
    resetPicture: () => setPictureDraft(null),
  };
}
