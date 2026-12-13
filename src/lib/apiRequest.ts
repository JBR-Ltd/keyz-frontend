"use client";

import {
  getAuthenticationSnapshot,
  refreshAuthentication,
  subscribeToAuthentication,
} from "@/lib/authSession";

// === Helpers

const pendingReads = new Map<string, Promise<Response>>();

function getSessionScope(): string {
  const authentication = getAuthenticationSnapshot();
  return JSON.stringify([
    authentication.generation,
    authentication.user?.id ?? null,
  ]);
}

/**
 * A request begun while the first session check was still running went out with
 * the same cookie that check was reading, so that check finishing is not someone
 * signing in or out. Treating it as one failed every page that loaded data on a
 * fresh visit, and reloading only raced again.
 */
function accountChangedSince(scope: string, startedWhileChecking: boolean): boolean {
  return !startedWhileChecking && scope !== getSessionScope();
}

subscribeToAuthentication(clearPendingApiReads);

function isAuthenticationEntryPoint(path: string): boolean {
  return (
    path.startsWith("/api/auth/login") ||
    path.startsWith("/api/auth/google") ||
    path.startsWith("/api/auth/verify-email") ||
    path.startsWith("/api/auth/register") ||
    path.startsWith("/api/auth/forgot-password") ||
    path.startsWith("/api/auth/reset-password") ||
    path.startsWith("/api/auth/resend-verification") ||
    path.startsWith("/api/auth/2fa/verify")
  );
}

function handleAuthenticationFailure(path: string, response: Response): void {
  if (response.status !== 401 || isAuthenticationEntryPoint(path)) return;

  // 401 also covers a wrong password on a flow that re-checks it while signed
  // in, so only the session endpoint decides whether the session really ended.
  void refreshAuthentication();
}

export function clearPendingApiReads(): void {
  pendingReads.clear();
}

// === Requests

export async function apiRequest(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  if (typeof window === "undefined" || !path.startsWith("/api/")) {
    return fetch(path, init);
  }

  const scope = getSessionScope();
  const startedWhileChecking = getAuthenticationSnapshot().status === "checking";
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);

  if (headers.has("Authorization")) {
    headers.delete("Authorization");
  }

  const requestInit = { ...init, credentials: "same-origin" as const, headers };

  if (method !== "GET") {
    // A read begun before a write must not satisfy a refresh following it.
    clearPendingApiReads();

    try {
      const response = await fetch(path, requestInit);
      handleAuthenticationFailure(path, response);

      if (accountChangedSince(scope, startedWhileChecking)) {
        throw new Error(
          "Your account changed. Reload to see your current data.",
        );
      }

      return response;
    } finally {
      clearPendingApiReads();
    }
  }

  let response: Response;

  if (
    requestInit.signal ||
    requestInit.body ||
    requestInit.cache === "reload"
  ) {
    // Independently cancellable requests cannot share another caller's signal.
    response = await fetch(path, requestInit);
  } else {
    const normalizedHeaders = [...headers.entries()].sort(([a], [b]) =>
      a.localeCompare(b),
    );
    const options = Object.fromEntries(
      Object.entries({
        ...requestInit,
        method,
        headers: normalizedHeaders,
      }).sort(([a], [b]) => a.localeCompare(b)),
    );
    const key = JSON.stringify([scope, path, options]);
    let request = pendingReads.get(key);

    if (!request) {
      request = fetch(path, requestInit);
      pendingReads.set(key, request);
    }

    try {
      response = (await request).clone();
    } finally {
      if (pendingReads.get(key) === request) {
        pendingReads.delete(key);
      }
    }
  }

  handleAuthenticationFailure(path, response);

  if (accountChangedSince(scope, startedWhileChecking)) {
    throw new Error("Your account changed. Reload to see your current data.");
  }

  return response;
}
