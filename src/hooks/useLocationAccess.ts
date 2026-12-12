"use client";

import { useCallback, useEffect, useState } from "react";

export type LocationAccess =
  | "checking"
  | "prompt"
  | "granted"
  | "denied"
  | "unavailable"
  | "unsupported";

export interface LocationAccessState {
  access: LocationAccess;
  requestAccess: () => void;
}

const REQUEST_TIMEOUT_MS = 20000;

/**
 * Asks for location as soon as `active` turns on, before anything else on the step.
 * Asking at the moment the camera opened let iOS hide the prompt behind the camera,
 * and a site the browser already remembers as blocked never prompts at all.
 */
export function useLocationAccess(active: boolean): LocationAccessState {
  const [access, setAccess] = useState<LocationAccess>("checking");

  const requestAccess = useCallback((): void => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setAccess("unsupported");
      return;
    }

    setAccess("checking");
    navigator.geolocation.getCurrentPosition(
      () => setAccess("granted"),
      (error) =>
        setAccess(
          error.code === error.PERMISSION_DENIED ? "denied" : "unavailable",
        ),
      { maximumAge: 60000, timeout: REQUEST_TIMEOUT_MS },
    );
  }, []);

  useEffect(() => {
    if (!active) {
      return;
    }

    let cancelled = false;
    let status: PermissionStatus | null = null;

    const onChange = (): void => {
      if (status?.state === "granted") setAccess("granted");
      if (status?.state === "denied") setAccess("denied");
    };

    const check = async (): Promise<void> => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        setAccess("unsupported");
        return;
      }

      try {
        status = await navigator.permissions.query({ name: "geolocation" });
      } catch {
        // Older Safari has no Permissions API; asking directly still shows the prompt
        status = null;
      }

      if (cancelled) return;

      if (status?.state === "denied") {
        setAccess("denied");
      } else {
        requestAccess();
      }

      status?.addEventListener("change", onChange);
    };

    void check();

    return () => {
      cancelled = true;
      status?.removeEventListener("change", onChange);
    };
  }, [active, requestAccess]);

  return { access, requestAccess };
}
