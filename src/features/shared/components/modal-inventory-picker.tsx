"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Tabs } from "radix-ui";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadMoreButton } from "@/components/ui/load-more-button";
import ListItem from "@/components/ui/list-item";
import { Loading } from "@/components/ui/loading";

export type InventoryPickerItem<T> = {
  id: string;
  title: string;
  subtitle: string[];
  icon: ReactNode;
  value: T;
  isDisabled?: boolean;
};

export type InventoryPickerLoader<T> = (
  query: string,
  after?: string,
) => Promise<
  | { ok: true; items: InventoryPickerItem<T>[]; next: string | null }
  | { ok: false; error: string }
>;

function PickerResults<T>({
  query,
  label,
  load,
  isPending,
  isSelected,
  onToggle,
}: {
  query: string;
  label: string;
  load: InventoryPickerLoader<T>;
  isPending: boolean;
  isSelected: (id: string) => boolean;
  onToggle: (item: InventoryPickerItem<T>) => void;
}) {
  const [items, setItems] = useState<InventoryPickerItem<T>[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    const timer = window.setTimeout(async () => {
      try {
        const result = await load(query);
        if (!isCurrent) return;
        if (result.ok) {
          setItems(result.items);
          setNext(result.next);
        } else setError(result.error);
      } catch {
        if (isCurrent) setError(`Unable to load ${label}.`);
      } finally {
        if (isCurrent) setIsLoading(false);
      }
    }, 250);
    return () => {
      isCurrent = false;
      window.clearTimeout(timer);
    };
  }, [attempt, label, load, query]);

  const loadMore = async () => {
    if (next === null || isLoadingMore) return;
    setIsLoadingMore(true);
    setError("");
    try {
      const result = await load(query, next);
      if (result.ok) {
        setItems((current) => [
          ...current,
          ...result.items.filter(
            (item) => !current.some(({ id }) => id === item.id),
          ),
        ]);
        setNext(result.next);
      } else setError(result.error);
    } catch {
      setError(`Unable to load more ${label}.`);
    } finally {
      setIsLoadingMore(false);
    }
  };

  if (isLoading) return <Loading label={`Loading ${label}`} />;
  return (
    <>
      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 text-sm text-destructive"
        >
          {error}
          <Button
            variant="outline"
            onClick={() => {
              if (next !== null) void loadMore();
              else {
                setError("");
                setIsLoading(true);
                setAttempt((current) => current + 1);
              }
            }}
          >
            Retry
          </Button>
        </div>
      )}
      {!error && !items.length && (
        <p className="text-sm text-muted-foreground">No matching {label}.</p>
      )}
      <div className="grid gap-1 sm:grid-cols-2">
        {items.map((item) => (
          <ListItem
            key={item.id}
            title={item.title}
            subtitle={item.subtitle}
            icon={item.icon}
            listType="modal"
            isSelected={isSelected(item.id)}
            ariaPressed={isSelected(item.id)}
            isDisabled={isPending || item.isDisabled}
            onClick={() => onToggle(item)}
          />
        ))}
      </div>
      {next !== null && !error && (
        <div className="flex justify-center">
          <LoadMoreButton
            loading={isLoadingMore}
            onClick={() => void loadMore()}
          />
        </div>
      )}
    </>
  );
}

export function ModalInventoryPicker<T>({
  open,
  onOpenChange,
  onCloseAutoFocus,
  title,
  loadDevices,
  loadBundles,
  onAdd,
  isPending,
  error,
}: {
  open: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onCloseAutoFocus?: (event: Event) => void;
  title: string;
  loadDevices: InventoryPickerLoader<T>;
  loadBundles: InventoryPickerLoader<T>;
  onAdd: (values: T[]) => void;
  isPending: boolean;
  error: string;
}) {
  const [deviceQuery, setDeviceQuery] = useState("");
  const [bundleQuery, setBundleQuery] = useState("");
  const [selected, setSelected] = useState(() => new Map<string, T>());

  const toggleItem = (
    tab: "devices" | "bundles",
    item: InventoryPickerItem<T>,
  ) => {
    const key = `${tab}:${item.id}`;
    setSelected((current) => {
      const next = new Map(current);
      if (next.has(key)) next.delete(key);
      else next.set(key, item.value);
      return next;
    });
  };

  const close = (isOpen: boolean) => {
    if (isPending) return;
    if (!isOpen) setSelected(new Map());
    onOpenChange(isOpen);
  };

  return (
    <AppDialog
      open={open}
      onOpenChange={close}
      onCloseAutoFocus={onCloseAutoFocus}
      title={title}
      variant="floating-medium"
    >
      <Tabs.Root defaultValue="devices" className="space-y-3 p-4">
        <Tabs.List
          aria-label="Inventory type"
          className="flex gap-2 border-b border-border"
        >
          <Tabs.Trigger
            value="devices"
            className="px-3 py-2 text-sm data-[state=active]:bg-accent"
          >
            Devices
          </Tabs.Trigger>
          <Tabs.Trigger
            value="bundles"
            className="px-3 py-2 text-sm data-[state=active]:bg-accent"
          >
            Bundles
          </Tabs.Trigger>
        </Tabs.List>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Tabs.Content value="devices" className="space-y-3">
          <Input
            aria-label="Search devices"
            placeholder="Search devices"
            maxLength={120}
            value={deviceQuery}
            onChange={(event) => setDeviceQuery(event.target.value)}
          />
          <PickerResults
            key={deviceQuery}
            query={deviceQuery}
            label="devices"
            load={loadDevices}
            isPending={isPending}
            isSelected={(id) => selected.has(`devices:${id}`)}
            onToggle={(item) => toggleItem("devices", item)}
          />
        </Tabs.Content>
        <Tabs.Content value="bundles" className="space-y-3">
          <Input
            aria-label="Search bundles"
            placeholder="Search bundles"
            maxLength={120}
            value={bundleQuery}
            onChange={(event) => setBundleQuery(event.target.value)}
          />
          <PickerResults
            key={bundleQuery}
            query={bundleQuery}
            label="bundles"
            load={loadBundles}
            isPending={isPending}
            isSelected={(id) => selected.has(`bundles:${id}`)}
            onToggle={(item) => toggleItem("bundles", item)}
          />
        </Tabs.Content>
      </Tabs.Root>
      <footer className="sticky bottom-0 flex items-center justify-end gap-2 border-t border-border bg-background p-4">
        <span role="status" className="mr-auto text-sm text-muted-foreground">
          {selected.size} selected
        </span>
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={() => close(false)}
        >
          Cancel
        </Button>
        <Button
          type="button"
          disabled={isPending || selected.size === 0}
          onClick={() => onAdd([...selected.values()])}
        >
          Add
        </Button>
      </footer>
    </AppDialog>
  );
}
