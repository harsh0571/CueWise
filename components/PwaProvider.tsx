"use client";

import { useEffect } from "react";

export function PwaProvider() {
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .catch(() => {
        // Ignore registration failures on unsupported origins/private modes
      });
  }, []);

  return null;
}
