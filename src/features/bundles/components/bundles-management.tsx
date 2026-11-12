"use client";

import { useState, type FormEvent } from "react";
import { Package, Plus, RobotArm, User, X } from "lucide-react";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { ManagementContainer } from "@/components/layout/management-container";
import ListItemSmall from "@/components/ui/list-item-small";

import FieldView from "@/components/ui/field-view";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { AddTile } from "@/components/ui/add-tile";
import { AppDialog } from "@/components/ui/app-dialog";
import ListItem from "@/components/ui/list-item";

// Inline fixtures for this page's UI preview; changes reset on reload.
type BundleUser = { id: string; name: string; username: string };
const users: BundleUser[] = [
  { id: "2024-11-0001", name: "Enrique Corpus", username: "ecorpus" },
  { id: "2026-07-0001", name: "Mathew Espejo", username: "mespejo" },
  { id: "2026-07-0002", name: "Isabella Cruz", username: "icruz" },
  { id: "2026-07-0003", name: "Gabriel Mendoza", username: "gmendoza" },
];
type BundleDevice = {
  id: string;
  type: string;
  brand: string;
  model: string;
  serial_no: string;
  bundle_id: string | null;
};
const initialDevices: BundleDevice[] = [
  {
    id: "M-0012",
    type: "Machine",
    brand: "Hailan",
    model: "X6",
    serial_no: "MEWMTCWEJ09",
    bundle_id: "1",
  },
  {
    id: "K-0002",
    type: "Keyboard",
    brand: "Logitech",
    model: "MX Keys",
    serial_no: "LG-MX-0001",
    bundle_id: null,
  },
  {
    id: "M-0023",
    type: "Mouse",
    brand: "Logitech",
    model: "S24R350",
    serial_no: "SM-S24-0001",
    bundle_id: null,
  },
  {
    id: "H-0025",
    type: "Headset",
    brand: "Logitech",
    model: "H390",
    serial_no: "LG-H390-0001",
    bundle_id: null,
  },
];
type Bundle = { id: string; name: string; created_at: string; updated_at: string };
type UserBundle = { id: string; user_id: string; bundle_id: string; created_at: string };
type BundleWithRelations = Bundle & {
  users: BundleUser[];
  devices: BundleDevice[];
};
type BundleValues = Pick<Bundle, "name">;
type BundleDraft = BundleValues & { id: string; user_ids: string[]; device_ids: string[] };
const initialBundles: Bundle[] = [
  {
    id: "1",
    name: "W 2024-002",
    created_at: "2026-11-01T00:00:00.000Z",
    updated_at: "2026-11-01T00:00:00.000Z",
  },
];

const deviceLabel = (device: BundleDevice) =>
  `${device.id} � ${device.brand} ${device.model}`;

export default function BundlesManagement() {
  const [bundles, setBundles] = useState(initialBundles);
  const [devices, setDevices] = useState(initialDevices);

  const [userBundles, setUserBundles] = useState<UserBundle[]>([
    { id: "ub-1", user_id: users[0].id, bundle_id: "1", created_at: "2026-11-01T00:00:00.000Z" },
  ]);
  const bundlesWithRelations = bundles.map((bundle) => ({
    ...bundle,
    users: users.filter((user) =>
      userBundles.some(
        (link) => link.bundle_id === bundle.id && link.user_id === user.id,
      ),
    ),
    devices: devices.filter((device) => device.bundle_id === bundle.id),
  }));
  const [query, setQuery] = useState("");
  const [userFilter, setUserFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"view" | "edit" | "create" | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");
  const [openDevicePicker, setOpenDevicePicker] = useState(false);
  const selected =
    bundlesWithRelations.find((bundle) => bundle.id === selectedId) ?? null;
  const selectedUsers = selected?.users ?? [];
  const bundleDevices = selected?.devices ?? [];
  const filtered = bundlesWithRelations.filter((bundle) => {
    const userSearch = bundle.users
      .map((user) => `${user.name} ${user.username}`)
      .join(" ");
    const deviceSearch = bundle.devices
      .map(
        (device) =>
          `${device.id} ${device.brand} ${device.model} ${device.serial_no}`,
      )
      .join(" ");
    return (
      (userFilter === "all" ||
        bundle.users.some((user) => user.id === userFilter)) &&
      `${bundle.name} ${userSearch} ${deviceSearch}`
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    );
  });

  function save(values: BundleDraft) {
    if (mode !== "create" && !selected) return;
    const creating = mode === "create";
    const now = new Date().toISOString();
    const saved = {
      name: values.name,
      created_at: creating ? now : selected!.created_at,
      updated_at: now,
      id: creating ? values.id : selected!.id,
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
      ...Array.from(new Set(values.user_ids)).map((userId) => ({
        id:
          current.find(
            (link) => link.bundle_id === saved.id && link.user_id === userId,
          )?.id ?? crypto.randomUUID(),
        user_id: userId,
        bundle_id: saved.id,
        created_at: current.find((link) => link.bundle_id === saved.id && link.user_id === userId)?.created_at ?? now,
      })),
    ]);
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
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <ManagementContainer
        panelSticky={false}
        list={
          <div className="flex h-full min-h-0 flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-semibold">Bundles</h2>
              <Button
                size="sm"
                onClick={() => {
                  setOpenDevicePicker(false);
                  setMode("create");
                  setNotice("");
                }}
              >
                <Plus />
                Create bundle
              </Button>
            </div>
            <Input
              aria-label="Search bundles"
              placeholder="Search by bundle, user, or device"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />

            <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pb-4">
              {filtered.map((bundle) => (
                <ListItemSmall
                  key={bundle.id}
                  title={bundle.name}
                  subtitle={[
                    bundle.users.map((user) => user.name).join(", ") ||
                      "No users",
                  ]}
                  icon={<Package className="size-6 text-background" />}
                  isSelected={
                    mode !== null &&
                    mode !== "create" &&
                    selectedId === bundle.id
                  }
                  onClick={() => {
                    setSelectedId(bundle.id);
                    setMode("view");
                    setNotice("");
                  }}
                  annotations={
                    <div className="flex flex-row gap-1">
                      <div className="flex flex-row items-center text-muted-foreground text-xs">
                        <User size={12} />
                        {bundle.users.length}
                      </div>
                      <div className="flex flex-row items-center text-muted-foreground text-xs">
                        <RobotArm size={12} />
                        {bundle.devices.length}
                      </div>
                    </div>
                  }
                />
              ))}
              {!filtered.length && (
                <div className="py-12 text-center">
                  <p className="font-medium">No bundles found</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Try another search or user.
                  </p>
                  <Button
                    variant="outline"
                    className="mt-3"
                    onClick={() => {
                      setQuery("");
                      setUserFilter("all");
                    }}
                  >
                    Clear Search
                  </Button>
                </div>
              )}
            </div>
            <p role="status" className="text-sm text-accent-foreground">
              {notice}
            </p>
            <p className="text-xs text-muted-foreground">
              Showing {filtered.length} of {bundles.length} bundles
            </p>
          </div>
        }
        panelPlaceholder={
          <div className="p-8 text-center text-muted-foreground">
            <Package className="mx-auto mb-3 size-8" />
            <p className="font-medium text-foreground">Select a bundle</p>
            <p className="mt-1 text-sm">View its assigned user and devices.</p>
          </div>
        }
        panel={{
          open: mode !== null,
          title:
            mode === "create"
              ? "Create bundle"
              : mode === "edit"
                ? "Edit bundle"
                : (selected?.name ?? "Bundle details"),
          description:
            mode === "create"
              ? "Give the bundle a unique name. A user and devices can be added optionally."
              : undefined,
          onOpenChange: (open) => {
            if (!open) setMode(null);
          },
          content:
            mode === "view" && selected ? (
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
                  <FieldView label="Bundle ID" value={selected.id} />
                  <FieldView label="Bundle name" value={selected.name} />
                  <FieldView
                    label="Created at"
                    value={new Intl.DateTimeFormat("en-PH", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Asia/Manila",
                    }).format(new Date(selected.created_at))}
                  />
                  <FieldView
                    label="Updated at"
                    value={new Intl.DateTimeFormat("en-PH", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Asia/Manila",
                    }).format(new Date(selected.updated_at))}
                  />
                </div>
                <section className="space-y-3" aria-label="Bundle users">
                  <h3 className="text-sm font-medium">Users (optional)</h3>
                  <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
                    {selectedUsers.map((user) => (
                      <ListItem
                        key={user.id}
                        title={user.name}
                        subtitle={[user.username]}
                        icon={<User className="size-6 text-background" />}
                      />
                    ))}
                    {!selectedUsers.length && (
                      <p className="text-sm text-muted-foreground">
                        No users assigned.
                      </p>
                    )}
                  </div>
                </section>
                <section className="space-y-3" aria-label="Bundle devices">
                  <h3 className="text-sm font-medium">Devices</h3>
                  <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
                    {bundleDevices.map((device) => (
                      <ListItem
                        key={device.id}
                        title={`${device.id} ${device.brand} ${device.model}`}
                        subtitle={[device.serial_no]}
                        icon={<DeviceIcon type={device.type} />}
                      />
                    ))}
                    {!bundleDevices.length && (
                      <p className="text-sm text-muted-foreground">
                        No devices linked.
                      </p>
                    )}
                  </div>
                </section>
                <div className="flex flex-wrap gap-2 self-end">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setOpenDevicePicker(false);
                      setMode("edit");
                    }}
                  >
                    Edit bundle
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => setDeleting(true)}
                  >
                    Delete bundle
                  </Button>
                </div>
              </div>
            ) : mode === "create" || (mode === "edit" && selected) ? (
              <BundleForm
                key={mode === "create" ? "create" : selected!.id}
                bundle={mode === "create" ? null : selected}
                bundles={bundles}
                devices={devices}
                users={users}
                initiallyOpenPicker={openDevicePicker}
                onSave={save}
                onCancel={() => setMode(mode === "edit" ? "view" : null)}
              />
            ) : null,
        }}
      />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title="Delete bundle?"
        description={
          selected
            ? `Remove ${selected.name} from this preview? The user and device records will remain.`
            : undefined
        }
        confirmLabel="Delete bundle"
        confirmVariant="destructive"
        onConfirm={() => {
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
          setDeleting(false);
          setSelectedId(null);
          setMode(null);
          setNotice("Bundle deleted from this preview.");
        }}
      />
    </div>
  );
}

function BundleForm({
  users,
  devices,
  initiallyOpenPicker = false,
  bundle,
  bundles,
  onSave,
  onCancel,
}: {
  bundle: BundleWithRelations | null;
  bundles: Bundle[];
  users: BundleUser[];
  devices: BundleDevice[];
  initiallyOpenPicker?: boolean;
  onSave: (values: BundleDraft) => void;
  onCancel: () => void;
}) {
  const [id] = useState(() => bundle?.id ?? crypto.randomUUID());
  const [name, setName] = useState(bundle?.name ?? "");
  const [userIds, setUserIds] = useState<string[]>(
    bundle?.users.map((user) => user.id) ?? [],
  );
  const [choosingUser, setChoosingUser] = useState(false);
  const [userQuery, setUserQuery] = useState("");
  const linkedUsers = users.filter((user) => userIds.includes(user.id));
  const pickerUsers = users.filter(
    (user) =>
      !userIds.includes(user.id) &&
      `${user.name} ${user.username} ${user.id}`
        .toLowerCase()
        .includes(userQuery.trim().toLowerCase()),
  );
  const [deviceIds, setDeviceIds] = useState<string[]>(
    devices
      .filter((device) => bundle && device.bundle_id === bundle.id)
      .map((device) => device.id),
  );
  const originalDeviceIds = devices
    .filter((device) => bundle && device.bundle_id === bundle.id)
    .map((device) => device.id);
  const availableDevices = devices.filter(
    (device) =>
      (device.bundle_id === null || device.bundle_id === bundle?.id) &&
      !deviceIds.includes(device.id),
  );
  const [choosingDevice, setChoosingDevice] = useState(initiallyOpenPicker);
  const [deviceQuery, setDeviceQuery] = useState("");
  const [deviceType, setDeviceType] = useState("all");
  const pickerDevices = availableDevices.filter(
    (device) =>
      (deviceType === "all" || device.type === deviceType) &&
      `${device.id} ${device.brand} ${device.model} ${device.serial_no}`
        .toLowerCase()
        .includes(deviceQuery.trim().toLowerCase()),
  );
  const linkedDevices = devices.filter((device) =>
    deviceIds.includes(device.id),
  );
  const [error, setError] = useState("");
  const dirty =
    !bundle ||
    name.trim() !== bundle.name ||
    userIds.length !== bundle.users.length ||
    userIds.some((id) => !bundle.users.some((user) => user.id === id)) ||
    deviceIds.length !== originalDeviceIds.length ||
    deviceIds.some((id) => !originalDeviceIds.includes(id));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return setError("Enter a bundle name.");
    if (
      bundles.some(
        (item) =>
          item.id !== bundle?.id &&
          item.name.toLowerCase() === name.trim().toLowerCase(),
      )
    )
      return setError("This bundle name is already taken.");
    if (userIds.some((id) => !users.some((user) => user.id === id)))
      return setError("Select valid users.");
    if (
      deviceIds.some(
        (id) =>
          !devices.some(
            (device) =>
              device.id === id &&
              (device.bundle_id === null || device.bundle_id === bundle?.id),
          ),
      )
    )
      return setError(
        "Choose devices that are not assigned to another bundle.",
      );
    onSave({ id, name: name.trim(), user_ids: userIds, device_ids: deviceIds });
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
      <div className="space-y-2"><Label htmlFor="bundle-id">Bundle ID</Label><Input id="bundle-id" value={bundle ? id : ""} placeholder="Autogenerated" disabled /></div>
      <div className="space-y-2">
        <Label htmlFor="bundle-name">Bundle name</Label>
        <Input
          id="bundle-name"
          required
          maxLength={120}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Agent workstation 01"
        />
      </div>
      </div>
      <section className="space-y-3" aria-label="Bundle users">
        <h3 className="text-sm font-medium">Users (optional)</h3>
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
          {linkedUsers.map((linkedUser) => (
            <ListItem
              key={linkedUser.id}
              title={linkedUser.name}
              subtitle={[linkedUser.username]}
              icon={<User className="size-6 text-background" />}
              annotations={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove ${linkedUser.name}`}
                  title="Remove user"
                  onClick={() =>
                    setUserIds((current) =>
                      current.filter((id) => id !== linkedUser.id),
                    )
                  }
                >
                  <X />
                </Button>
              }
            />
          ))}
          <AddTile
            title="Add user"
            description="Choose users"
            disabled={linkedUsers.length === users.length}
            onClick={() => {
              setUserQuery("");
              setChoosingUser(true);
            }}
          />
        </div>
        <AppDialog
          open={choosingUser}
          onOpenChange={setChoosingUser}
          title="Add user"
          description="Choose a user for this bundle. A bundle can have multiple users or no users."
          variant="floating-medium"
        >
          <div className="space-y-4 p-4">
            <div className="space-y-2">
              <Label htmlFor="user-picker-search">Search users</Label>
              <Input
                id="user-picker-search"
                placeholder="Search by name, username, or ID"
                value={userQuery}
                onChange={(event) => setUserQuery(event.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {pickerUsers.map((user) => (
                <ListItemSmall
                  key={user.id}
                  title={user.name}
                  subtitle={[user.username]}
                  icon={<User className="size-6 text-background" />}
                  onClick={() => {
                    setUserIds((current) =>
                      current.includes(user.id)
                        ? current
                        : [...current, user.id],
                    );
                    setChoosingUser(false);
                    setError("");
                  }}
                />
              ))}
            </div>
            {!pickerUsers.length && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No users match your search.
              </p>
            )}
          </div>
        </AppDialog>
      </section>
      <section className="space-y-3" aria-label="Bundle devices">
        <h3 className="text-sm font-medium">Devices</h3>
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3 ">
          {linkedDevices.map((device) => (
            <ListItem
              key={device.id}
              title={`${device.id} ${device.brand} ${device.model}`}
              subtitle={[device.serial_no]}
              icon={<DeviceIcon type={device.type} />}
              annotations={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove ${deviceLabel(device)}`}
                  title="Remove device"
                  onClick={() =>
                    setDeviceIds((current) =>
                      current.filter((id) => id !== device.id),
                    )
                  }
                >
                  <X />
                </Button>
              }
            />
          ))}
          <AddTile
            title="Add device"
            disabled={availableDevices.length === 0}
            description="Choose from inventory"
            onClick={() => {
              setDeviceQuery("");
              setDeviceType("all");
              setChoosingDevice(true);
            }}
          />
        </div>
        <AppDialog
          open={choosingDevice}
          onOpenChange={setChoosingDevice}
          title="Add device"
          description="Choose an available device to add to this bundle."
          variant="floating-medium"
        >
          <div className="space-y-4 p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_180px]">
              <div className="space-y-2">
                <Label htmlFor="picker-search">Search devices</Label>
                <Input
                  id="picker-search"
                  placeholder="Search by ID, brand, model, or serial"
                  value={deviceQuery}
                  onChange={(event) => setDeviceQuery(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="picker-type">Type</Label>
                <Select
                  id="picker-type"
                  value={deviceType}
                  onChange={(event) => setDeviceType(event.target.value)}
                >
                  <option value="all">All types</option>
                  {Array.from(
                    new Set(devices.map((device) => device.type)),
                  ).map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {pickerDevices.map((device) => (
                <ListItemSmall
                  key={device.id}
                  title={`${device.brand} ${device.model}`}
                  subtitle={[device.id, device.serial_no]}
                  icon={<DeviceIcon type={device.type} />}
                  annotations={
                    <span className="text-xs text-muted-foreground">
                      {device.type}
                    </span>
                  }
                  onClick={() => {
                    setDeviceIds((current) =>
                      current.includes(device.id)
                        ? current
                        : [...current, device.id],
                    );
                    setChoosingDevice(false);
                    setError("");
                  }}
                />
              ))}
            </div>
            {!pickerDevices.length && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No available devices match your search and type.
              </p>
            )}
          </div>
        </AppDialog>
      </section>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={!dirty}>
          {bundle ? "Save changes" : "Create bundle"}
        </Button>
      </div>
    </form>
  );
}

