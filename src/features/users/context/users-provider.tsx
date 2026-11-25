"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { createId } from "@/utils/create-id";
import { roleOptions } from "../constant/users";
import type { User, UserProfileRecord } from "../lib/types";
import type { UserInput, UserResult } from "../lib/contracts";
import { listUsers } from "../actions/list-users";
import { getUser } from "../actions/get-user";
import { createUser } from "../actions/create-user";
import { updateUser } from "../actions/update-user";
import { setUserStatus } from "../actions/set-user-status";
import { useUserPicture } from "../hooks/use-user-picture";
import { UsersContext, type UserDraft } from "./users-context";

const emptyDraft = (): UserDraft => ({
  id: "",
  name: "",
  username: "",
  role: "AGENT",
  status: "ACTIVE",
  password: "",
  repeatPassword: "",
  operationId: "",
  isVisible: false,
  error: "",
  fieldErrors: {},
});

const accountFields = ({ id, name, username, role, status }: User): User => ({
  id,
  name,
  username,
  role,
  status,
});

type PictureChange = { version: number; fileId: string | null };

// An earlier list request may return after a picture save or refresh.
const applyPictureChanges = (
  records: UserProfileRecord[],
  changes: Map<string, PictureChange>,
  version: number,
) => records.map((user) => {
  const change = changes.get(user.id);
  return change && change.version > version
    ? { ...user, picture_file_id: change.fileId }
    : user;
});

export function UsersProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [users, setUsers] = useState<UserProfileRecord[]>([]);
  const [draft, setDraft] = useState<UserDraft>(emptyDraft);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState<UserProfileRecord | null>(null);
  const [mode, setMode] = useState<"view" | "edit" | "create" | null>(null);
  const [loadingPage, setLoadingPage] = useState<"first" | "more" | null>("first");
  const [isPending, setIsPending] = useState(false);
  const [listError, setListError] = useState("");
  const [actionError, setActionError] = useState("");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const request = useRef(0);
  const selection = useRef(0);
  const isBusy = useRef(false);
  const pictureVersion = useRef(0);
  const pictureChanges = useRef(new Map<string, PictureChange>());

  const { resetPicture, ...picture } = useUserPicture({
    target: mode === "edit" ? selected : null,
    isBusyRef: isBusy,
    setIsPending,
    onPictureChange: updatePictureReference,
  });

  useEffect(() => {
    const generation = ++request.current;
    const timer = setTimeout(async () => {
      setLoadingPage("first");
      setListError("");
      const version = pictureVersion.current;
      try {
        const result = await listUsers({ query, role, status: statusFilter });
        if (generation !== request.current) return;
        if (result.ok) {
          setUsers(applyPictureChanges(result.users, pictureChanges.current, version));
          setNextCursor(result.next);
        } else {
          setUsers([]);
          setNextCursor(null);
          setListError(result.error);
        }
      } catch {
        if (generation === request.current)
          setListError("Unable to load users. Please retry.");
      } finally {
        if (generation === request.current) setLoadingPage(null);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      request.current = generation + 1;
    };
  }, [query, role, statusFilter, revision]);
  async function loadMore() {
    if (loadingPage || !nextCursor) return;
    const generation = request.current;
    const version = pictureVersion.current;
    setLoadingPage("more");
    setListError("");
    try {
      const result = await listUsers({
        query,
        role,
        status: statusFilter,
        after: nextCursor,
      });
      if (generation !== request.current) return;
      if (result.ok) {
        const page = applyPictureChanges(result.users, pictureChanges.current, version);
        setUsers((current) => [
          ...current,
          ...page.filter(
            (user) => !current.some((item) => item.id === user.id),
          ),
        ]);
        setNextCursor(result.next);
      } else setListError(result.error);
    } catch {
      if (generation === request.current)
        setListError("Unable to load more users. Retry.");
    } finally {
      if (generation === request.current) setLoadingPage(null);
    }
  }
  function close() {
    if (isBusy.current) return;
    ++selection.current;
    setDraft(emptyDraft());
    resetPicture();
    setMode(null);
    setActionError("");
  }
  async function selectUser(user: UserProfileRecord) {
    if (isBusy.current) return;
    const generation = ++selection.current;
    setSelected(user);
    setMode("view");
    setDraft(emptyDraft());
    resetPicture();
    setActionError("");
    try {
      const result = await getUser(user.id);
      if (generation !== selection.current) return;
      if (result.ok) setSelected(result.user);
      else setActionError(result.error);
    } catch {
      if (generation === selection.current)
        setActionError("Unable to refresh this profile. Retry from the list.");
    }
  }
  async function mutate(
    operation: () => Promise<UserResult>,
    isCreating = false,
  ) {
    if (isBusy.current) return;
    isBusy.current = true;
    ++selection.current;
    setIsPending(true);
    setActionError("");
    try {
      const result = await operation();
      if (!result.ok) {
        setDraft((current) => ({
          ...current,
          error: result.error,
          fieldErrors: result.fields ?? {},
        }));
        setActionError(result.error);
        if (result.user) setSelected(result.user);
        if (result.partial) {
          setRevision((value) => value + 1);
          router.refresh();
        }
        return;
      }
      setSelected(result.user);
      setDraft(emptyDraft());
      resetPicture();
      setMode("view");
      if (isCreating) {
        setQuery("");
        setRole("all");
        setStatusFilter("all");
      }
      setRevision((value) => value + 1);
      if (result.selfChanged) router.refresh();
    } catch {
      const message = isCreating
        ? "The result could not be confirmed. Keep this form open and retry to reconcile the account."
        : "The result could not be confirmed. Reload the profile before retrying.";
      setDraft((current) => ({ ...current, error: message }));
      setActionError(message);
    } finally {
      isBusy.current = false;
      setIsPending(false);
    }
  }
  function save(input: UserInput) {
    if (mode === "create") return mutate(() => createUser(input), true);
    if (mode === "edit" && selected)
      return mutate(() => updateUser(input, accountFields(selected)));
    return Promise.resolve();
  }

  function updatePictureReference(targetId: string, fileId: string | null) {
    pictureChanges.current.set(targetId, { version: ++pictureVersion.current, fileId });
    setSelected((current) =>
      current?.id === targetId ? { ...current, picture_file_id: fileId } : current,
    );
    setUsers((current) =>
      current.map((user) =>
        user.id === targetId ? { ...user, picture_file_id: fileId } : user,
      ),
    );
  }

  return (
    <UsersContext.Provider
      value={{
        users,
        roles: [...roleOptions],
        filtered: users,
        query,
        role,
        statusFilter,
        setStatusFilter,
        selected,
        mode,
        draft,
        ...picture,
        isPending,
        isLoading: loadingPage === "first",
        isLoadingMore: loadingPage === "more",
        listError,
        actionError,
        nextCursor,
        loadMore,
        retry: () => setRevision((value) => value + 1),
        updateDraft: (values) =>
          setDraft((current) => ({ ...current, ...values })),
        selectedId: mode && mode !== "create" ? (selected?.id ?? null) : null,
        setQuery,
        setRole,
        save,
        close,
        selectUser,
        toggleStatus: () =>
          selected
            ? mutate(() =>
                setUserStatus(
                  accountFields(selected),
                  selected.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
                  createId(),
                ),
              )
            : Promise.resolve(),
        openCreate: () => {
          if (isBusy.current) return;
          ++selection.current;
          setActionError("");
          setDraft({ ...emptyDraft(), operationId: createId() });
          resetPicture();
          setMode("create");
        },
        openEdit: () => {
          if (isBusy.current || !selected || actionError) return;
          ++selection.current;
          setDraft({
            ...emptyDraft(),
            ...accountFields(selected),
            operationId: createId(),
          });
          resetPicture();
          setMode("edit");
        },
        cancelForm: () => {
          if (isBusy.current) return;
          setDraft(emptyDraft());
          resetPicture();
          setActionError("");
          setMode(mode === "edit" ? "view" : null);
        },
        clearFilters: () => {
          setQuery("");
          setRole("all");
          setStatusFilter("all");
        },
      }}
    >
      {children}
    </UsersContext.Provider>
  );
}
