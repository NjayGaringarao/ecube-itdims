"use client";
import { LoaderCircle } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import FieldView from "@/components/ui/field-view";
import ListItemSmall from "@/components/ui/list-item-small";
import { Button } from "@/components/ui/button";
import { Toast } from "@/components/ui/toast";
import { DeviceIcon } from "@/features/shared/utils/device-icon";
import { deviceLabel } from "@/features/shared/utils/device-label";
import { enumLabel } from "@/features/shared/utils/enum-label";
import { useUserDashboard } from "../context/use-user-dashboard";

const UserDashboard = () => {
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
    <main className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4">
      <header>
        <h1 className="text-xl font-semibold">My bundles</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your linked bundles, their devices, and deployment locations.
        </p>
      </header>
      <div className="space-y-4" aria-busy={loading || loadingMore}>
        {bundles.map((bundle) => (
          <Card
            key={bundle.id}
            role="region"
            aria-label={`Bundle ${bundle.name}`}
          >
            <CardHeader>
              <h2 className="text-lg font-semibold">{bundle.name}</h2>
              <CardDescription>
                {bundle.devices.length} linked{" "}
                {bundle.devices.length === 1 ? "device" : "devices"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                <FieldView label="Bundle ID" value={bundle.id} />
                <FieldView
                  label="Deployment"
                  value={bundle.deployment?.name ?? "Undeployed"}
                />
                <FieldView
                  label="Room"
                  value={bundle.deployment?.room_name ?? "Not assigned"}
                />
                {bundle.deployment && (
                  <>
                    <FieldView
                      label="Deployment type"
                      value={enumLabel(bundle.deployment.type)}
                    />
                    <FieldView
                      label="Coordinates"
                      value={`${bundle.deployment.coordinate_x}, ${bundle.deployment.coordinate_y}`}
                    />
                  </>
                )}
              </div>
              <section
                aria-label={`Devices in ${bundle.name}`}
                className="space-y-3"
              >
                <h3 className="text-sm font-medium">Devices</h3>
                <div className="grid grid-cols-1 gap-x-3 gap-y-0.5 md:grid-cols-2 xl:grid-cols-3">
                  {bundle.devices.map((device) => (
                    <ListItemSmall
                      key={device.id}
                      title={deviceLabel(device)}
                      subtitle={[device.serial_no ?? "Not specified"]}
                      icon={<DeviceIcon type={device.type} />}
                      annotations={
                        <div className="flex flex-col text-right text-[10px] text-muted-foreground">
                          <span>{enumLabel(device.type)}</span>
                          <span>{enumLabel(device.condition)}</span>
                          <span>{enumLabel(device.status)}</span>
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
            </CardContent>
          </Card>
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
      <p role="status" className="text-xs text-muted-foreground">
        {bundles.length} bundles loaded
      </p>
      {notification && (
        <Toast
          key={notification.id}
          variant="error"
          message={notification.message}
          onDismiss={() => dismissNotification(notification.id)}
        />
      )}
    </main>
  );
};

export default UserDashboard;
