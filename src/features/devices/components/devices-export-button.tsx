"use client";

import { useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Toast } from "@/components/ui/toast";
import { downloadResponse } from "@/features/shared/utils/download-response";

type Props = {
  query: string;
  type: string;
  status: string;
  availability: "all" | "available" | "in-use";
};

export function DevicesExportButton({
  query,
  type,
  status,
  availability,
}: Props) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const exportDevices = async () => {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/devices/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, type, status, availability }),
      });
      if (!response.ok) {
        const failure = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        setError(failure?.error ?? "Unable to export devices.");
        return;
      }

      await downloadResponse(response, "devices.csv");
    } catch {
      setError("Unable to export devices. Please retry.");
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        size="xs"
        variant="outline"
        aria-busy={pending}
        disabled={pending}
        onClick={() => void exportDevices()}
      >
        {pending ? (
          <LoaderCircle aria-hidden className="motion-safe:animate-spin" />
        ) : (
          <Download aria-hidden />
        )}
        {pending ? "Exporting…" : "Export"}
      </Button>
      {error && (
        <Toast
          variant="error"
          message={error}
          onDismiss={() => setError("")}
        />
      )}
    </>
  );
}
