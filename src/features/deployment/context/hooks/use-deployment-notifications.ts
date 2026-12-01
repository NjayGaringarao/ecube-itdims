"use client";

import { useCallback, useRef, useState } from "react";
import type { DeploymentNotification } from "../deployment-context";

export const useDeploymentNotifications = () => {
  const [deploymentNotification, setDeploymentNotification] =
    useState<DeploymentNotification | null>(null);
  const notificationId = useRef(0);

  const notify = useCallback(
    (message: string, variant: "success" | "error" = "success") => {
      setDeploymentNotification({
        id: ++notificationId.current,
        message,
        variant,
      });
    },
    [],
  );

  const dismissDeploymentNotification = useCallback((id: number) => {
    setDeploymentNotification((current) =>
      current?.id === id ? null : current,
    );
  }, []);

  return {
    deploymentNotification,
    notify,
    dismissDeploymentNotification,
  };
};
