"use client";

/**
 * Global Error Boundary for Next.js App Router
 * This catches errors that occur in the root layout
 */

import { useEffect } from "react";
import { handleError } from "@/lib/errorHandler";
import Error from "./error";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log global errors
    handleError(error, {
      source: "global-error-boundary",
      digest: error.digest,
    }).catch(() => {
      // Silently fail if logging fails
    });
  }, [error]);

  return <Error error={error} reset={reset} />;
}
