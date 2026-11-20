"use client";

import { useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Toast } from "@/components/ui/toast";
import { downloadResponse } from "@/features/shared/utils/download-response";

type Props = {
  query: string;
  deploymentFilter: "all" | "deployed" | "undeployed";
};

export function BundlesExportButton({ query, deploymentFilter }: Props) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const exportBundles = async () => {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/bundles/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, deploymentFilter }),
      });
      if (!response.ok) {
        const failure = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        setError(failure?.error ?? "Unable to export bundles.");
        return;
      }

      await downloadResponse(response, "bundles.csv");
    } catch {
      setError("Unable to export bundles. Please retry.");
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
        onClick={() => void exportBundles()}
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
