"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { roleOptions } from "../constant/users";
import type { User } from "../lib/types";
import type { UserInput, UserResult } from "../lib/contracts";
import { listUsers } from "../actions/list-users";
import { getUser } from "../actions/get-user";
import { createUser } from "../actions/create-user";
import { updateUser } from "../actions/update-user";
import { setUserStatus } from "../actions/set-user-status";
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
  visible: false,
  error: "",
  fieldErrors: {},
});
export function UsersProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [draft, setDraft] = useState<UserDraft>(emptyDraft);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState<User | null>(null);
  const [mode, setMode] = useState<"view" | "edit" | "create" | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [listError, setListError] = useState("");
  const [actionError, setActionError] = useState("");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const request = useRef(0);
  const selection = useRef(0);
  const busy = useRef(false);
  useEffect(() => {
    const generation = ++request.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      setListError("");
      try {
        const result = await listUsers({ query, role, status: statusFilter });
        if (generation !== request.current) return;
        if (result.ok) {
          setUsers(result.users);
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
        if (generation === request.current) setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      request.current = generation + 1;
    };
  }, [query, role, statusFilter, revision]);
  async function loadMore() {
    if (loading || !nextCursor) return;
    const generation = request.current;
    setLoading(true);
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
        setUsers((current) => [
          ...current,
          ...result.users.filter(
            (user) => !current.some((item) => item.id === user.id),
          ),
        ]);
        setNextCursor(result.next);
      } else setListError(result.error);
    } catch {
      if (generation === request.current)
        setListError("Unable to load more users. Retry.");
    } finally {
      if (generation === request.current) setLoading(false);
    }
  }
  function close() {
    if (busy.current) return;
    ++selection.current;
    setDraft(emptyDraft());
    setMode(null);
    setActionError("");
  }
  async function selectUser(user: User) {
    if (busy.current) return;
    const generation = ++selection.current;
    setSelected(user);
    setMode("view");
    setDraft(emptyDraft());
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
    creating = false,
  ) {
    if (busy.current) return;
    busy.current = true;
    ++selection.current;
    setPending(true);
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
      setMode("view");
      if (creating) {
        setQuery("");
        setRole("all");
        setStatusFilter("all");
      }
      setRevision((value) => value + 1);
      if (result.selfChanged) router.refresh();
    } catch {
      const message = creating
        ? "The result could not be confirmed. Keep this form open and retry to reconcile the account."
        : "The result could not be confirmed. Reload the profile before retrying.";
      setDraft((current) => ({ ...current, error: message }));
      setActionError(message);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  function save(input: UserInput) {
    if (mode === "create") return mutate(() => createUser(input), true);
    if (mode === "edit" && selected)
      return mutate(() => updateUser(input, selected));
    return Promise.resolve();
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
        pending,
        loading,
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
                  selected,
                  selected.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
                  crypto.randomUUID(),
                ),
              )
            : Promise.resolve(),
        openCreate: () => {
          if (busy.current) return;
          ++selection.current;
          setActionError("");
          setDraft({ ...emptyDraft(), operationId: crypto.randomUUID() });
          setMode("create");
        },
        openEdit: () => {
          if (busy.current || !selected || actionError) return;
          ++selection.current;
          setDraft({
            ...emptyDraft(),
            ...selected,
            operationId: crypto.randomUUID(),
          });
          setMode("edit");
        },
        cancelForm: () => {
          if (busy.current) return;
          setDraft(emptyDraft());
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
