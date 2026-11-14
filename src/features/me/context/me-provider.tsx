"use client";

import { useState, type ReactNode } from "react";
import { passwordPattern } from "@/constants/regex";
import type { MeAuth, MeDraft, MeProfile } from "../lib/types";
import { useActor } from "@/features/app-shell/context/use-actor";
import { MeContext } from "./me-context";

export function MeProvider({ children }: { children: ReactNode }) {
  const actor = useActor();
  const initialProfile: MeProfile = { id: actor.id, name: actor.name, role: actor.role, picture_file_id: actor.picture_file_id };
  const initialAuth: MeAuth = { email: actor.email };
  const [profile, setProfile] = useState(initialProfile);
  const [auth, setAuth] = useState(initialAuth);
  const [picture, setPicture] = useState<File | null>(null);
  const [draft, setDraft] = useState<MeDraft>({
    name: initialProfile.name,
    username: initialAuth.email.split("@")[0],
    password: "",
    repeatPassword: "",
    picture: null,
  });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const passwordDirty =
    draft.password.length > 0 || draft.repeatPassword.length > 0;
  const passwordValid =
    passwordPattern.test(draft.password) &&
    draft.password === draft.repeatPassword;
  const dirty =
    draft.name !== profile.name ||
    draft.username !== auth.email.split("@")[0] ||
    draft.picture !== picture;

  function updateDraft(value: Partial<MeDraft>) {
    setDraft((current) => ({ ...current, ...value }));
    if ("password" in value || "repeatPassword" in value) {
      setPasswordError("");
      setPasswordMessage("");
    } else {
      setError("");
      setMessage("");
    }
  }

  function choosePicture(file: File) {
    setMessage("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError("Choose an image no larger than 20 MB.");
      return;
    }
    updateDraft({ picture: file });
  }

  function reset() {
    setDraft((current) => ({
      ...current,
      name: profile.name,
      username: auth.email.split("@")[0],
      picture,
    }));
    setError("");
    setMessage("");
  }

  function save() {
    if (!dirty) return;
    const name = draft.name.trim();
    const username = draft.username.trim().toLowerCase();
    if (!name) return setError("Enter your name.");
    if (!/^[a-z0-9]+(?:[._][a-z0-9]+)*$/.test(username))
      return setError(
        "Use letters and numbers separated by single dots or underscores.",
      );
    // Local UI only: keep Auth email separate from the public profile.
    setProfile({ ...profile, name });
    setAuth({ email: username + "@gmail.com" });
    setPicture(draft.picture);
    setDraft((current) => ({ ...current, name, username }));
    setError("");
    setMessage(
      "Profile saved for this session. Authentication and file uploads are not connected.",
    );
  }

  function resetPassword() {
    setDraft((current) => ({ ...current, password: "", repeatPassword: "" }));
    setPasswordError("");
    setPasswordMessage("");
  }

  function savePassword() {
    if (!passwordDirty) return;
    if (!passwordValid) {
      setPasswordError(
        "Use at least 8 characters and make sure both passwords match.",
      );
      return;
    }
    // Validate and discard credentials until Auth integration is connected.
    resetPassword();
    setPasswordMessage(
      "Password validated. Authentication updates are not connected.",
    );
  }

  return (
    <MeContext.Provider
      value={{
        profile,
        draft,
        dirty,
        error,
        message,
        updateDraft,
        choosePicture,
        reset,
        save,
        passwordDirty,
        passwordValid,
        passwordError,
        passwordMessage,
        resetPassword,
        savePassword,
      }}
    >
      {children}
    </MeContext.Provider>
  );
}
