"use client";

import { useState, type ReactNode } from "react";
import type {
  Bundle,
  BundleUser,
  BundleDevice,
  UserBundle,
  BundleDraft,
  BundleDeployment,
} from "@/features/bundles/lib/types";
import { deviceTypes } from "@/features/devices/constant/devices";
import { BundlesContext } from "./bundles-context";

// Inline fixtures for this page's UI preview; changes reset on reload.
const users: BundleUser[] = [
  {
    id: "2024-11-0001",
    name: "Enrique Corpus",
    username: "ecorpus",
    role: "EXECUTIVE",
  },
  {
    id: "2026-07-0001",
    name: "Mathew Espejo",
    username: "mespejo",
    role: "IT",
  },
  {
    id: "2026-07-0002",
    name: "Isabella Cruz",
    username: "icruz",
    role: "AGENT",
  },
  {
    id: "2026-07-0003",
    name: "Gabriel Mendoza",
    username: "gmendoza",
    role: "AGENT",
  },
];

const deployments: BundleDeployment[] = [
  {
    id: "D-0001",
    name: "Workstation 01",
    type: "WORKSTATION",
    room_name: "Operations",
  },
  {
    id: "D-0002",
    name: "Workstation 02",
    type: "WORKSTATION",
    room_name: "Operations",
  },
  {
    id: "D-0003",
    name: "Network Rack 01",
    type: "NETWORK",
    room_name: "Network Room",
  },
];

const initialDevices: BundleDevice[] = [
  {
    id: "M-0012",
    type: "MACHINE",
    brand: "Hailan",
    model: "X6",
    serial_no: "MEWMTCWEJ09",
    bundle_id: "1",
  },
  {
    id: "K-0002",
    type: "KEYBOARD",
    brand: "Logitech",
    model: "MX Keys",
    serial_no: "LG-MX-0001",
    bundle_id: null,
  },
  {
    id: "M-0023",
    type: "MOUSE",
    brand: "Logitech",
    model: "S24R350",
    serial_no: "SM-S24-0001",
    bundle_id: null,
  },
  {
    id: "H-0025",
    type: "HEADSET",
    brand: "Logitech",
    model: "H390",
    serial_no: "LG-H390-0001",
    bundle_id: null,
  },
];

const initialBundles: Bundle[] = [
  {
    id: "1",
    name: "W 2024-002",
    deployment_id: "D-0001",
    created_at: "2026-11-01T00:00:00.000Z",
    updated_at: "2026-11-01T00:00:00.000Z",
  },
];

const emptyDraft = (): BundleDraft => ({
  id: "",
  name: "",
  deployment_id: null,
  user_ids: [],
  device_ids: [],
  error: "",
});

export function BundlesProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<BundleDraft>(emptyDraft);
  const [choosingUser, setChoosingUser] = useState(false);
  const [choosingDevice, setChoosingDevice] = useState(false);
  const [userQuery, setUserQuery] = useState("");
  const [deviceQuery, setDeviceQuery] = useState("");
  const [deviceType, setDeviceType] = useState("all");

  const resetDraft = () => {
    setDraft(emptyDraft());
    setChoosingUser(false);
    setChoosingDevice(false);
    setUserQuery("");
    setDeviceQuery("");
    setDeviceType("all");
  };

  const [bundles, setBundles] = useState(initialBundles);
  const [devices, setDevices] = useState(initialDevices);

  const [userBundles, setUserBundles] = useState<UserBundle[]>([
    {
      id: "ub-1",
      user_id: users[0].id,
      bundle_id: "1",
      created_at: "2026-11-01T00:00:00.000Z",
    },
  ]);

  const bundlesWithRelations = bundles.map((bundle) => ({
    ...bundle,
    deployment:
      deployments.find((item) => item.id === bundle.deployment_id) ?? null,
    users: users.filter((user) =>
      userBundles.some(
        (link) => link.bundle_id === bundle.id && link.user_id === user.id,
      ),
    ),
    devices: devices.filter((device) => device.bundle_id === bundle.id),
  }));

  const [query, setQuery] = useState("");
  const [deploymentFilter, setDeploymentFilter] = useState<
    "all" | "deployed" | "undeployed"
  >("all");
  const [userFilter, setUserFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"view" | "edit" | "create" | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");

  const selected =
    bundlesWithRelations.find((bundle) => bundle.id === selectedId) ?? null;

  const filtered = bundlesWithRelations.filter((bundle) => {
    const userSearch = bundle.users
      .map((user) => `${user.name} ${user.username}`)
      .join(" ");
    const deviceSearch = bundle.devices
      .map((device) =>
        [device.id, device.brand, device.model, device.serial_no]
          .filter(Boolean)
          .join(" "),
      )
      .join(" ");
    return (
      (deploymentFilter === "all" ||
        (deploymentFilter === "deployed"
          ? bundle.deployment_id !== null
          : bundle.deployment_id === null)) &&
      (userFilter === "all" ||
        bundle.users.some((user) => user.id === userFilter)) &&
      `${bundle.name} ${userSearch} ${deviceSearch}`
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    );
  });

  const persist = (values: BundleDraft) => {
    const creating = mode === "create";
    const now = new Date().toISOString();

    const saved: Bundle = {
      id: creating ? values.id : selected!.id,
      name: values.name,
      deployment_id: values.deployment_id,
      created_at: creating ? now : selected!.created_at,
      updated_at: now,
    };

    setBundles((current) =>
      creating
        ? [saved, ...current]
        : current.map((bundle) => (bundle.id === saved.id ? saved : bundle)),
    );

    setDevices((current) =>
      current.map((device) =>
        values.device_ids.includes(device.id)
          ? { ...device, bundle_id: saved.id }
          : device.bundle_id === saved.id
            ? { ...device, bundle_id: null }
            : device,
      ),
    );

    setUserBundles((current) => [
      ...current.filter((link) => link.bundle_id !== saved.id),
      ...Array.from(new Set(values.user_ids)).map((userId) => {
        const existing = current.find(
          (link) => link.bundle_id === saved.id && link.user_id === userId,
        );
        return {
          id: existing?.id ?? crypto.randomUUID(),
          user_id: userId,
          bundle_id: saved.id,
          created_at: existing?.created_at ?? now,
        };
      }),
    ]);

    resetDraft();

    setSelectedId(saved.id);

    setMode("view");

    if (creating) {
      setQuery("");
      setUserFilter("all");
    }

    setNotice(
      creating
        ? "Bundle created in this preview."
        : "Bundle updated in this preview.",
    );
  };

  const linkedUsers = users.filter((user) => draft.user_ids.includes(user.id));

  const linkedDevices = devices.filter((device) =>
    draft.device_ids.includes(device.id),
  );

  const availableUsers = users.filter(
    (user) => !draft.user_ids.includes(user.id),
  );

  const availableDevices = devices.filter(
    (device) =>
      (device.bundle_id === null ||
        (mode === "edit" && device.bundle_id === selected?.id)) &&
      !draft.device_ids.includes(device.id),
  );

  const originalUsers = selected?.users ?? [];

  const originalDevices = selected?.devices ?? [];

  const dirty =
    mode === "create" ||
    (!!selected &&
      (draft.name.trim() !== selected.name ||
        draft.deployment_id !== selected.deployment_id ||
        draft.user_ids.length !== originalUsers.length ||
        draft.user_ids.some(
          (id) => !originalUsers.some((user) => user.id === id),
        ) ||
        draft.device_ids.length !== originalDevices.length ||
        draft.device_ids.some(
          (id) => !originalDevices.some((device) => device.id === id),
        )));

  const save = () => {
    if (mode !== "create" && (mode !== "edit" || !selected)) return;

    const fail = (error: string) =>
      setDraft((current) => ({ ...current, error }));

    if (
      draft.deployment_id !== null &&
      !deployments.some((item) => item.id === draft.deployment_id)
    )
      return fail("Select a valid deployment.");

    if (!draft.name.trim()) return fail("Enter a bundle name.");

    if (
      bundles.some(
        (bundle) =>
          bundle.id !== (mode === "edit" ? selected?.id : null) &&
          bundle.name.toLowerCase() === draft.name.trim().toLowerCase(),
      )
    )
      return fail("This bundle name is already taken.");

    if (draft.user_ids.some((id) => !users.some((user) => user.id === id)))
      return fail("Select valid users.");

    if (
      draft.device_ids.some(
        (id) =>
          !devices.some(
            (device) =>
              device.id === id &&
              (device.bundle_id === null ||
                (mode === "edit" && device.bundle_id === selected?.id)),
          ),
      )
    )
      return fail("Choose devices that are not assigned to another bundle.");
    persist({ ...draft, name: draft.name.trim() });
  };

  const close = () => {
    resetDraft();
    setDeleting(false);
    setMode(null);
  };

  const deleteBundle = () => {
    if (!selected) return;

    setBundles((current) =>
      current.filter((bundle) => bundle.id !== selected.id),
    );

    setDevices((current) =>
      current.map((device) =>
        device.bundle_id === selected.id
          ? { ...device, bundle_id: null }
          : device,
      ),
    );

    setUserBundles((current) =>
      current.filter((link) => link.bundle_id !== selected.id),
    );
    close();
    setSelectedId(null);
    setNotice("Bundle deleted from this preview.");
  };

  return (
    <BundlesContext.Provider
      value={{
        bundles,
        deployments,
        filtered,
        selected,
        mode,
        query,
        deploymentFilter,
        setDeploymentFilter,
        notice,
        deleting,
        draft,
        dirty,
        selectedId: mode !== null && mode !== "create" ? selectedId : null,
        linkedUsers,
        linkedDevices,
        availableUsers,
        availableDevices,
        deviceTypes: [...deviceTypes],
        choosingUser,
        choosingDevice,
        userQuery,
        deviceQuery,
        deviceType,
        setQuery,
        setDeleting,
        setChoosingUser,
        setChoosingDevice,
        setUserQuery,
        setDeviceQuery,
        setDeviceType,
        setDeployment: (deployment_id) =>
          setDraft((current) => ({ ...current, deployment_id })),
        setName: (name) => setDraft((current) => ({ ...current, name })),
        selectBundle: (bundle) => {
          resetDraft();
          setSelectedId(bundle.id);
          setMode("view");
          setNotice("");
        },
        openCreate: () => {
          resetDraft();
          setDraft({ ...emptyDraft(), id: crypto.randomUUID() });
          setMode("create");
          setNotice("");
        },
        openEdit: () => {
          if (selected) {
            resetDraft();
            setDraft({
              id: selected.id,
              name: selected.name,
              deployment_id: selected.deployment_id,
              user_ids: selected.users.map((user) => user.id),
              device_ids: selected.devices.map((device) => device.id),
              error: "",
            });
            setMode("edit");
          }
        },
        openUserPicker: () => {
          setUserQuery("");
          setChoosingUser(true);
        },
        openDevicePicker: () => {
          setDeviceQuery("");
          setDeviceType("all");
          setChoosingDevice(true);
        },
        addUser: (user) => {
          setDraft((current) => ({
            ...current,
            user_ids: Array.from(new Set([...current.user_ids, user.id])),
            error: "",
          }));
          setChoosingUser(false);
        },
        removeUser: (id) =>
          setDraft((current) => ({
            ...current,
            user_ids: current.user_ids.filter((value) => value !== id),
          })),
        addDevice: (device) => {
          if (!availableDevices.some((item) => item.id === device.id)) return;
          setDraft((current) => ({
            ...current,
            device_ids: Array.from(new Set([...current.device_ids, device.id])),
            error: "",
          }));
          setChoosingDevice(false);
        },
        removeDevice: (id) =>
          setDraft((current) => ({
            ...current,
            device_ids: current.device_ids.filter((value) => value !== id),
          })),
        clearSearch: () => {
          setDeploymentFilter("all");
          setQuery("");
          setUserFilter("all");
        },
        requestDelete: () => {
          if (selected) setDeleting(true);
        },
        cancelForm: () => {
          resetDraft();
          setMode(mode === "edit" ? "view" : null);
        },
        close,
        save,
        deleteBundle,
      }}
    >
      {children}
    </BundlesContext.Provider>
  );
}
