"use client";

import { apiRequest, clearPendingApiReads } from "@/lib/apiRequest";
import { useEffect, useState } from "react";
import { resolveApiError } from "@/lib/errors";
import { clearHostListingStorage } from "@/lib/hostListings";
import {
  clearAuthentication,
  getAuthenticationSnapshot,
  subscribeToAuthentication,
} from "@/lib/authSession";

export interface AuthenticatedUser {
  avatarUrl: string | null;
  city: string | null;
  email: string;
  firstName: string;
  id: number;
  emailVerified: boolean;
  /** False for an account that only signs in with Google. */
  hasPassword?: boolean;
  identityVerified: boolean;
  lastName: string;
  phone: string | null;
  /** False until the number was confirmed with a code texted to it. */
  phoneVerified?: boolean;
  role: "ADMIN" | "AGENT" | "LANDLORD" | "TENANT";
  sellerRating: number;
  twoFactorEnabled: boolean;
  /** The part of a name a verified person can still change. */
  username: string | null;
}

export interface LoginSession {
  createdAt: string;
  /** The session making the request. It is the one you must not end by accident. */
  current: boolean;
  deviceName: string;
  expiresAt: string;
  id: number;
  ipAddress: string | null;
}

export type DataExportStatus =
  | "QUEUED"
  | "PROCESSING"
  | "READY"
  | "FAILED"
  | "EXPIRED";

export interface DataExport {
  downloadUrl: string | null;
  expiresAt: string | null;
  failureReason: string | null;
  id: number;
  requestedAt: string;
  status: DataExportStatus;
}

export interface ProfileEdit {
  city?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  username?: string;
}

/** Switches keyed by the name the screen uses, stored per account. */
export type AccountPreferences = Record<string, boolean>;

interface ApiEnvelope {
  data: unknown;
  message: string;
  success: boolean;
}

export interface AccountActionResult {
  message: string;
  success: boolean;
}

export interface AuthenticatedUserState {
  error: string | null;
  isLoading: boolean;
  user: AuthenticatedUser | null;
}

let cachedUser: AuthenticatedUser | null = null;
let cachedUserScope = "";
let userRequestScope = "";
let userVersion = 0;
let userRequest: Promise<
  AccountActionResult & { user: AuthenticatedUser | null }
> | null = null;

function isApiEnvelope(value: unknown): value is ApiEnvelope {
  return (
    value !== null &&
    typeof value === "object" &&
    "success" in value &&
    typeof value.success === "boolean" &&
    "message" in value &&
    typeof value.message === "string" &&
    "data" in value
  );
}

function isAuthenticatedUser(value: unknown): value is AuthenticatedUser {
  return (
    value !== null &&
    typeof value === "object" &&
    "id" in value &&
    typeof value.id === "number" &&
    "firstName" in value &&
    typeof value.firstName === "string" &&
    "lastName" in value &&
    typeof value.lastName === "string" &&
    "email" in value &&
    typeof value.email === "string" &&
    "role" in value &&
    (value.role === "ADMIN" ||
      value.role === "AGENT" ||
      value.role === "LANDLORD" ||
      value.role === "TENANT") &&
    "sellerRating" in value &&
    typeof value.sellerRating === "number" &&
    "emailVerified" in value &&
    typeof value.emailVerified === "boolean" &&
    "identityVerified" in value &&
    typeof value.identityVerified === "boolean"
  );
}

async function parseApiResponse(response: Response): Promise<ApiEnvelope> {
  const value: unknown = await response.json().catch(() => null);

  if (!isApiEnvelope(value)) {
    throw new Error("The account server returned an invalid response.");
  }

  if (!response.ok || !value.success) {
    throw new Error(resolveApiError(value, "The account request failed."));
  }

  return value;
}

function getAccountScope(): string {
  const authentication = getAuthenticationSnapshot();
  return JSON.stringify([
    authentication.generation,
    authentication.user?.id ?? null,
  ]);
}

function getScopedCachedUser(): AuthenticatedUser | null {
  return cachedUserScope === getAccountScope() ? cachedUser : null;
}

function clearAuthenticationState(): void {
  userVersion += 1;
  cachedUser = null;
  userRequest = null;
  clearPendingApiReads();
  clearAuthentication();
}

async function authenticatedRequest(
  path: string,
  init: RequestInit = {},
): Promise<ApiEnvelope> {
  const authentication = getAuthenticationSnapshot();

  if (authentication.status !== "authenticated") {
    throw new Error("Your session has expired. Log in again.");
  }

  const scope = getAccountScope();

  const response = await apiRequest(path, init);
  const envelope = await parseApiResponse(response);

  if (scope !== getAccountScope()) {
    throw new Error("Your account changed. Reload your account details.");
  }

  return envelope;
}

export async function getAuthenticatedUser(): Promise<
  AccountActionResult & { user: AuthenticatedUser | null }
> {
  const scope = getAccountScope();
  const user = getScopedCachedUser();

  if (user) {
    return { success: true, message: "", user };
  }

  if (userRequest && userRequestScope === scope) {
    return userRequest;
  }

  const version = userVersion;
  userRequestScope = scope;
  userRequest = (async () => {
    try {
      const envelope = await authenticatedRequest("/api/users/me");

      if (!isAuthenticatedUser(envelope.data)) {
        throw new Error("The account server returned invalid user details.");
      }

      if (version !== userVersion || scope !== getAccountScope()) {
        throw new Error("Your account changed. Reload your account details.");
      }

      cachedUser = envelope.data;
      cachedUserScope = scope;
      return { success: true, message: envelope.message, user: cachedUser };
    } catch (error) {
      return {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Your account details could not be loaded.",
        user: null,
      };
    } finally {
      if (userRequestScope === scope && userVersion === version) {
        userRequest = null;
      }
    }
  })();

  return userRequest;
}

export function useAuthenticatedUser(): AuthenticatedUserState {
  const user = getScopedCachedUser();
  const [state, setState] = useState<AuthenticatedUserState>({
    error: null,
    isLoading: user === null,
    user,
  });

  useEffect(() => {
    let isActive = true;

    const loadUser = (): void => {
      const user = getScopedCachedUser();
      setState({ error: null, isLoading: user === null, user });

      void getAuthenticatedUser().then((result) => {
        if (!isActive) {
          return;
        }

        setState({
          error: result.success ? null : result.message,
          isLoading: false,
          user: result.user,
        });
      });
    };

    loadUser();
    const unsubscribe = subscribeToAuthentication(loadUser);

    return () => {
      isActive = false;
      unsubscribe();
    };
  }, []);

  return state;
}

/**
 * Drops the cached account so the next screen fetches it again. Called after anything
 * that changes the account on the server without returning it, such as passing
 * identity verification, which otherwise kept "Verify identity" on screen.
 */
export function forgetAccountDetails(): void {
  userVersion += 1;
  userRequest = null;
  cachedUser = null;
}

function cacheUser(value: unknown): AuthenticatedUser {
  if (!isAuthenticatedUser(value)) {
    throw new Error("The account server returned invalid user details.");
  }

  userVersion += 1;
  userRequest = null;
  cachedUser = value;
  cachedUserScope = getAccountScope();
  return value;
}

export async function updateProfile(
  edit: ProfileEdit,
): Promise<AccountActionResult & { user: AuthenticatedUser | null }> {
  try {
    const envelope = await authenticatedRequest("/api/users/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(edit),
    });

    return {
      success: true,
      message: envelope.message,
      user: cacheUser(envelope.data),
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "Your profile was not saved.",
      user: null,
    };
  }
}

/** Texts a code to the number. The number is saved only once the code comes back. */
export async function sendPhoneCode(
  phone: string,
): Promise<AccountActionResult> {
  try {
    const envelope = await authenticatedRequest("/api/users/me/phone/code", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone }),
    });

    return { success: true, message: envelope.message };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "The code was not sent.",
    };
  }
}

export async function confirmPhoneCode(
  code: string,
): Promise<AccountActionResult & { user: AuthenticatedUser | null }> {
  try {
    const envelope = await authenticatedRequest("/api/users/me/phone/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });

    return {
      success: true,
      message: envelope.message,
      user: cacheUser(envelope.data),
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Your number was not verified.",
      user: null,
    };
  }
}

export async function uploadAvatar(
  file: File,
): Promise<AccountActionResult & { user: AuthenticatedUser | null }> {
  try {
    const body = new FormData();
    body.append("image", file, file.name);

    const envelope = await authenticatedRequest("/api/users/me/avatar", {
      method: "POST",
      body,
    });

    return {
      success: true,
      message: envelope.message,
      user: cacheUser(envelope.data),
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "That photo was not saved.",
      user: null,
    };
  }
}

export async function getPreferences(): Promise<AccountPreferences> {
  try {
    const envelope = await authenticatedRequest("/api/users/me/preferences");

    return envelope.data !== null && typeof envelope.data === "object"
      ? (envelope.data as AccountPreferences)
      : {};
  } catch {
    return {};
  }
}

export async function savePreferences(
  preferences: AccountPreferences,
): Promise<AccountActionResult> {
  try {
    const envelope = await authenticatedRequest("/api/users/me/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(preferences),
    });

    return { success: true, message: envelope.message };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Those preferences were not saved.",
    };
  }
}

// === Two step sign-in

export interface TwoFactorSetup {
  /** Typed in by hand when the QR code cannot be scanned. */
  secret: string;
  /** What the QR code encodes. Opens the authenticator app directly on a phone. */
  otpauthUri: string;
}

function isTwoFactorSetup(value: unknown): value is TwoFactorSetup {
  return (
    value !== null &&
    typeof value === "object" &&
    "secret" in value &&
    typeof value.secret === "string" &&
    "otpauthUri" in value &&
    typeof value.otpauthUri === "string"
  );
}

/** A new authenticator secret to scan. Sign-in is unchanged until it is confirmed. */
export async function startTwoFactorSetup(): Promise<
  AccountActionResult & { setup: TwoFactorSetup | null }
> {
  try {
    const envelope = await authenticatedRequest("/api/auth/2fa/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });

    return {
      success: isTwoFactorSetup(envelope.data),
      message: envelope.message,
      setup: isTwoFactorSetup(envelope.data) ? envelope.data : null,
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Two step sign-in could not be set up.",
      setup: null,
    };
  }
}

/** Confirms the first code. The recovery codes come back once and are never shown again. */
export async function enableTwoFactor(
  code: string,
): Promise<AccountActionResult & { recoveryCodes: string[] }> {
  try {
    const envelope = await authenticatedRequest("/api/auth/2fa/enable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });

    userVersion += 1;
    userRequest = null;
    cachedUser = null;
    return {
      success: true,
      message: envelope.message,
      recoveryCodes: Array.isArray(envelope.data)
        ? envelope.data.filter(
            (item): item is string => typeof item === "string",
          )
        : [],
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "That code is not right.",
      recoveryCodes: [],
    };
  }
}

/** The password, or for a Google-only account, a code from the app or a recovery code. */
export async function disableTwoFactor(proof: {
  code?: string;
  password?: string;
}): Promise<AccountActionResult> {
  try {
    const envelope = await authenticatedRequest("/api/auth/2fa/disable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(proof),
    });

    userVersion += 1;
    userRequest = null;
    cachedUser = null;
    return { success: true, message: envelope.message };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "That was not turned off.",
    };
  }
}

export async function changeAccountPassword(
  oldPassword: string,
  newPassword: string,
): Promise<AccountActionResult> {
  try {
    const envelope = await authenticatedRequest("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ oldPassword, newPassword }),
    });

    return { success: true, message: envelope.message };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Password could not be changed.",
    };
  }
}

export async function logOutAccount(): Promise<AccountActionResult> {
  try {
    const envelope = await authenticatedRequest("/api/auth/logout", {
      method: "POST",
    });
    clearAuthenticationState();
    return { success: true, message: envelope.message };
  } catch (error) {
    clearAuthenticationState();
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "The server logout failed.",
    };
  }
}

export async function deleteAccount(): Promise<AccountActionResult> {
  try {
    const envelope = await authenticatedRequest("/api/auth/account", {
      method: "DELETE",
    });
    clearAuthenticationState();
    await clearHostListingStorage().catch(() => undefined);

    return { success: true, message: envelope.message };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Account could not be deleted.",
    };
  }
}

// === Devices and deactivation

export async function getSessions(): Promise<LoginSession[]> {
  try {
    const envelope = await authenticatedRequest("/api/auth/sessions");

    return Array.isArray(envelope.data)
      ? (envelope.data as LoginSession[])
      : [];
  } catch {
    return [];
  }
}

export async function endSession(
  sessionId: number,
): Promise<AccountActionResult> {
  try {
    const envelope = await authenticatedRequest(
      `/api/auth/sessions/${sessionId}`,
      {
        method: "DELETE",
      },
    );

    return { success: true, message: envelope.message };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "That device was not signed out.",
    };
  }
}

export async function endOtherSessions(): Promise<AccountActionResult> {
  try {
    const envelope = await authenticatedRequest(
      "/api/auth/sessions?exceptCurrent=true",
      { method: "DELETE" },
    );

    return { success: true, message: envelope.message };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Those devices were not signed out.",
    };
  }
}

/** Reversible. Signing in again brings the account and its listings back. */
export async function deactivateAccount(): Promise<AccountActionResult> {
  try {
    const envelope = await authenticatedRequest("/api/auth/deactivate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmation: "DEACTIVATE" }),
    });

    clearAuthenticationState();
    return { success: true, message: envelope.message };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "The account was not deactivated.",
    };
  }
}

// === Data export

export async function requestDataExport(): Promise<
  AccountActionResult & { export: DataExport | null }
> {
  try {
    const envelope = await authenticatedRequest("/api/users/me/data-exports", {
      method: "POST",
    });

    return {
      success: true,
      message: envelope.message,
      export: envelope.data as DataExport,
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "That request was not accepted.",
      export: null,
    };
  }
}

export async function getDataExports(): Promise<DataExport[]> {
  try {
    const envelope = await authenticatedRequest("/api/users/me/data-exports");

    return Array.isArray(envelope.data) ? (envelope.data as DataExport[]) : [];
  } catch {
    return [];
  }
}
