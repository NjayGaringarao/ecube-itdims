"use client";

import { LoaderCircle, LocateOff } from "lucide-react";
import ListItemSmall from "@/components/ui/list-item-small";
import { Button } from "@/components/ui/button";
import { Toast } from "@/components/ui/toast";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { deviceLabel } from "@/features/shared/utils/device-label";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { useUserDashboard } from "../context/use-user-dashboard";
import { MyBundleRoomMap } from "./my-bundle-room-map";

export const MyBundles = () => {
  const {
    bundles,
    loading,
    loadingMore,
    failed,
    hasMore,
    loadMore,
    notification,
    dismissNotification,
  } = useUserDashboard();
  return (
    <section className="flex flex-col gap-2" aria-labelledby="my-bundles-title">
      <h1 id="my-bundles-title" className="text-xl text-muted-foreground font-semibold">
        My Device Deployment
      </h1>

      <div className="flex flex-col gap-2" aria-busy={loading || loadingMore}>
        {bundles.map((bundle) => (
          <div
            key={bundle.id}
            role="region"
            aria-label={`Bundle ${bundle.name}`}
            className="border-border rounded-sm border bg-surface shadow-sm"
          >
            <div className="flex h-[40vh] md:h-[60vh] w-full flex-col items-center justify-center bg-foreground/5">
              {bundle.deployment ? (
                <MyBundleRoomMap bundle={bundle} />
              ) : (
                <div className="flex items-center gap-2 text-base text-muted-foreground">
                  <LocateOff aria-hidden size={32} />
                  <p>Not Deployed</p>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 p-4 bg-foreground/5 border-t border-border">
              <h2 className="text-lg font-semibold">{bundle.name}</h2>

              <section
                aria-label={`Devices in ${bundle.name}`}
                className="space-y-3"
              >
                <div className="grid grid-cols-1 gap-x-3 gap-y-0.5 md:grid-cols-2 xl:grid-cols-3">
                  {bundle.devices.map((device) => (
                    <ListItemSmall
                      key={device.id}
                      title={deviceLabel(device)}
                      subtitle={[device.serial_no ?? "Not specified"]}
                      icon={<DeviceIcon type={device.type} />}
                      annotations={
                        <div className="flex flex-col text-right text-[10px] text-muted-foreground">
                          <span>{enumLabel(device.condition)}</span>
                        </div>
                      }
                    />
                  ))}
                </div>
                {!bundle.devices.length && (
                  <p className="text-sm text-muted-foreground">
                    No devices linked.
                  </p>
                )}
              </section>
            </div>
          </div>
        ))}
        {(loading || loadingMore) && (
          <p
            role="status"
            className="flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground"
          >
            <LoaderCircle aria-hidden className="size-4 animate-spin" />
            Loading your bundles...
          </p>
        )}
        {!loading && !failed && !bundles.length && (
          <p
            role="status"
            className="py-10 text-center text-sm text-muted-foreground"
          >
            No bundles are linked to your account.
          </p>
        )}
      </div>
      {hasMore && (
        <Button
          type="button"
          variant="outline"
          disabled={loading || loadingMore}
          onClick={loadMore}
        >
          Load more
        </Button>
      )}

      {notification && (
        <Toast
          key={notification.id}
          variant="error"
          message={notification.message}
          onDismiss={() => dismissNotification(notification.id)}
        />
      )}
    </section>
  );
};
