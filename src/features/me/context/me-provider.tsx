"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { passwordPattern, usernamePattern } from "@/constants/regex";
import { uploadFile } from "@/features/files/lib/upload-file";
import { useActor } from "@/features/app-shell/context/use-actor";
import { createId } from "@/utils/create-id";
import { getMe } from "../actions/get-me";
import { preparePicture } from "../actions/prepare-picture";
import { saveProfile } from "../actions/save-profile";
import { savePassword as persistPassword } from "../actions/save-password";
import { recoverCredentialAudit } from "../actions/recover-credential-audit";
import { pictureMaxBytes, pictureMimeTypes } from "../constant/me";
import type {
  MeDraft,
  MeSnapshot,
  CredentialRecovery,
  PictureSaveProgress,
} from "../lib/types";
import { MeContext, type MeNotification } from "./me-context";
export const MeProvider = ({ children }: { children: ReactNode }) => {
  const actor = useActor();
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<MeSnapshot>({
    authId: actor.auth_id,
    profile: {
      id: actor.id,
      name: actor.name,
      role: actor.role,
      picture_file_id: actor.picture_file_id,
    },
    username: actor.email.split("@")[0],
    picture: null,
  });
  const saved = useRef(snapshot);
  const [draft, setDraft] = useState<MeDraft>({
    name: actor.name,
    username: actor.email.split("@")[0],
    password: "",
    repeatPassword: "",
    picture: null,
    pictureIntent: "keep",
  });
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [profileNeedsReload, setProfileNeedsReload] = useState(false);
  const [ready, setReady] = useState(false);
  const readyRef = useRef(false);
  const busy = useRef(false);
  const request = useRef(0);
  const uploadAttempt = useRef(0);
  const uploadController = useRef<AbortController | null>(null);
  const [pictureSaveProgress, setPictureSaveProgress] =
    useState<PictureSaveProgress | null>(null);
  const [notification, setNotification] = useState<MeNotification | null>(null);
  const notificationId = useRef(0);
  const [profileRecovery, setProfileRecovery] =
    useState<CredentialRecovery | null>(null);
  const [passwordRecovery, setPasswordRecovery] =
    useState<CredentialRecovery | null>(null);
  const notify = useCallback(
    (message: string, variant: "success" | "error" = "error") =>
      setNotification({ id: ++notificationId.current, message, variant }),
    [],
  );
  const adopt = useCallback((data: MeSnapshot, remainingUsername?: string) => {
    setProfileNeedsReload(false);
    saved.current = data;
    setSnapshot(data);
    setDraft((current) => ({
      ...current,
      name: data.profile.name,
      username: remainingUsername ?? data.username,
      picture: null,
      pictureIntent: "keep",
    }));
    readyRef.current = true;
    setReady(true);
  }, []);
  const dirty =
    draft.name !== snapshot.profile.name ||
    draft.username !== snapshot.username ||
    draft.pictureIntent !== "keep";
  const dirtyRef = useRef(dirty);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);
  const load = useCallback(
    async (renewOnly = false) => {
      const sequence = ++request.current;
      if (!renewOnly) setLoading(true);
      try {
        const result = await getMe();
        if (sequence !== request.current) return;
        if (!result.ok) {
          notify(result.error);
          return;
        }
        if (readyRef.current && saved.current.authId !== result.data.authId) {
          uploadAttempt.current++;
          uploadController.current?.abort();
          uploadController.current = null;
          setPictureSaveProgress(null);
          setDraft((current) => ({
            ...current,
            password: "",
            repeatPassword: "",
          }));
          setProfileRecovery(null);
          setPasswordRecovery(null);
          adopt(result.data);
          notify(
            "Your signed-in account changed. Unsaved drafts were cleared.",
          );
          router.refresh();
          return;
        }
        if (renewOnly && readyRef.current && dirtyRef.current) {
          const samePicture =
            saved.current.profile.picture_file_id ===
            result.data.profile.picture_file_id;
          saved.current = {
            ...saved.current,
            profile: {
              ...saved.current.profile,
              role: result.data.profile.role,
            },
            picture: samePicture ? result.data.picture : saved.current.picture,
          };
          setSnapshot((current) => ({
            ...current,
            profile: { ...current.profile, role: result.data.profile.role },
            picture: samePicture ? result.data.picture : current.picture,
          }));
        } else adopt(result.data);
        if (result.data.pictureError) notify(result.data.pictureError);
      } catch {
        if (sequence === request.current)
          notify("Unable to load your profile. Refocus the page to try again.");
      } finally {
        if (sequence === request.current) setLoading(false);
      }
    },
    [adopt, notify, router],
  );
  useEffect(() => {
    const requests = request;
    const timer = setTimeout(() => void load(readyRef.current), 0);
    const focus = () => {
      if (!busy.current) void load(readyRef.current);
    };
    window.addEventListener("focus", focus);
    return () => {
      clearTimeout(timer);
      requests.current++;
      window.removeEventListener("focus", focus);
    };
  }, [load]);
  useEffect(() => {
    const attempts = uploadAttempt;
    const controller = uploadController;
    return () => {
      attempts.current++;
      controller.current?.abort();
    };
  }, []);
  const updateDraft = (value: Partial<MeDraft>) => {
    if (busy.current) return;
    if (
      ["name", "username", "picture", "pictureIntent"].some(
        (key) => key in value,
      )
    ) {
      dirtyRef.current = true;
    }
    setDraft((current) => ({ ...current, ...value }));
  };
  const choosePicture = (file: File) => {
    if (busy.current) return;
    if (
      !pictureMimeTypes.includes(
        file.type as (typeof pictureMimeTypes)[number],
      ) ||
      file.size < 1 ||
      file.size > pictureMaxBytes
    )
      return notify("Choose a JPEG, PNG, or WebP image up to 20 MiB.");
    updateDraft({ picture: file, pictureIntent: "replace" });
  };
  const passwordDirty = !!draft.password || !!draft.repeatPassword;
  const passwordValid =
    draft.password.length <= 4096 &&
    passwordPattern.test(draft.password) &&
    draft.password === draft.repeatPassword;
  const save = async () => {
    if (
      busy.current ||
      !ready ||
      !dirty ||
      profileRecovery ||
      profileNeedsReload
    )
      return;
    if (passwordRecovery && draft.username !== snapshot.username)
      return notify(
        "Finish saving your password before changing your username.",
      );
    if (
      !draft.name.trim() ||
      draft.name.length > 120 ||
      draft.username.length > 64 ||
      !usernamePattern.test(draft.username.trim().toLowerCase())
    )
      return notify("Enter a valid name and username.");
    busy.current = true;
    setPending(true);
    request.current++;
    const operation = createId();
    const attempt = ++uploadAttempt.current;
    const reportPictureProgress = (progress: PictureSaveProgress | null) => {
      if (attempt === uploadAttempt.current) setPictureSaveProgress(progress);
    };
    try {
      let uploadId: string | null = null;
      if (draft.pictureIntent === "replace" && draft.picture) {
        reportPictureProgress({ phase: "preparing", percent: null });
        const prepared = await preparePicture({
          name: draft.picture.name,
          type: draft.picture.type,
          size: draft.picture.size,
          expectedAuthId: snapshot.authId,
        });
        if (!prepared.ok) {
          if (prepared.reloadRequired) setProfileNeedsReload(true);
          notify(prepared.error);
          return;
        }
        if (attempt !== uploadAttempt.current) return;
        const controller = new AbortController();
        uploadController.current = controller;
        reportPictureProgress({ phase: "uploading", percent: 0 });
        const uploaded = await uploadFile(
          prepared.data,
          draft.picture,
          ({ loaded, total }) => {
            const expected = total ?? draft.picture?.size ?? null;
            if (!expected) return;
            const percent = Math.min(
              100,
              Math.round((loaded / expected) * 100),
            );
            reportPictureProgress({
              phase: percent >= 100 ? "confirming" : "uploading",
              percent,
            });
          },
          controller.signal,
        );
        uploadController.current = null;
        if (!uploaded.ok) {
          notify(uploaded.error);
          return;
        }
        uploadId = uploaded.data;
        reportPictureProgress({ phase: "saving", percent: null });
      }
      const result = await saveProfile({
        name: draft.name,
        username: draft.username,
        pictureIntent: draft.pictureIntent,
        uploadId,
        operation,
        original: {
          authId: snapshot.authId,
          name: snapshot.profile.name,
          picture_file_id: snapshot.profile.picture_file_id,
          username: snapshot.username,
        },
      });
      if (result.ok) {
        adopt(result.data);
        notify(
          result.warning ?? "Profile saved.",
          result.warning ? "error" : "success",
        );
      } else {
        if (result.reloadRequired) setProfileNeedsReload(true);
        if (result.snapshot)
          adopt(
            result.snapshot,
            result.snapshot.username === draft.username.trim().toLowerCase()
              ? undefined
              : draft.username,
          );
        if (result.receipt)
          setProfileRecovery({ operation, receipt: result.receipt });
        notify(result.error);
      }
      router.refresh();
    } catch {
      setProfileNeedsReload(true);
      notify(
        "The result could not be confirmed. Reset to reload the saved profile before another attempt.",
      );
    } finally {
      if (attempt === uploadAttempt.current) {
        uploadController.current = null;
        setPictureSaveProgress(null);
      }
      busy.current = false;
      setPending(false);
    }
  };
  const resetPassword = () => {
    if (!busy.current)
      setDraft((current) => ({ ...current, password: "", repeatPassword: "" }));
  };
  const savePassword = async () => {
    if (busy.current || !ready || !passwordDirty || passwordRecovery) return;
    if (profileRecovery)
      return notify(
        "Finish saving your profile before changing your password.",
      );
    if (!passwordValid)
      return notify("Both passwords must match and meet the password rule.");
    busy.current = true;
    setPending(true);
    const operation = createId();
    try {
      const result = await persistPassword({
        password: draft.password,
        repeatPassword: draft.repeatPassword,
        operation,
        expectedAuthId: snapshot.authId,
      });
      if (result.ok) notify("Password saved.", "success");
      else {
        if (result.receipt)
          setPasswordRecovery({ operation, receipt: result.receipt });
        notify(result.error);
      }
      router.refresh();
    } catch {
      notify(
        "Password result is uncertain. Sign in again and verify it before another change.",
      );
    } finally {
      setDraft((current) => ({ ...current, password: "", repeatPassword: "" }));
      busy.current = false;
      setPending(false);
    }
  };
  const recoverAudit = async (kind: "profile" | "password") => {
    const recovery = kind === "profile" ? profileRecovery : passwordRecovery;
    if (!recovery || busy.current) return;
    busy.current = true;
    setPending(true);
    try {
      const result = await recoverCredentialAudit(recovery);
      if (!result.ok) return notify(result.error);
      if (kind === "profile") setProfileRecovery(null);
      else setPasswordRecovery(null);
      notify("Save confirmation completed.", "success");
    } catch {
      notify(
        "Unable to finish saving the confirmation. You can try Finish saving again.",
      );
    } finally {
      busy.current = false;
      setPending(false);
    }
  };
  const pictureExists =
    draft.pictureIntent === "replace"
      ? !!draft.picture
      : draft.pictureIntent === "keep" && !!snapshot.profile.picture_file_id;
  return (
    <MeContext.Provider
      value={{
        profile: snapshot.profile,
        draft,
        dirty,
        pending,
        loading,
        ready,
        profileNeedsReload,
        pictureSource:
          draft.pictureIntent === "replace"
            ? draft.picture
            : draft.pictureIntent === "remove"
              ? null
              : (snapshot.picture?.url ?? null),
        pictureName:
          draft.picture?.name ??
          snapshot.picture?.originalName ??
          "Profile picture",
        pictureExists,
        pictureSaveProgress,
        passwordDirty,
        passwordValid,
        profileRecovery,
        passwordRecovery,
        notification,
        dismissNotification: (id) =>
          setNotification((current) => (current?.id === id ? null : current)),
        updateDraft,
        choosePicture,
        removePicture: () =>
          updateDraft({
            picture: null,
            pictureIntent: snapshot.profile.picture_file_id ? "remove" : "keep",
          }),
        reset: () => {
          if (!busy.current) void load();
        },
        save,
        resetPassword,
        savePassword,
        recoverAudit,
      }}
    >
      {children}
    </MeContext.Provider>
  );
};
