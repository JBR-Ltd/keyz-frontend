"use client";

import { apiRequest } from "@/lib/apiRequest";
import { resolveApiError } from "@/lib/errors";

// === Types

export type RefundFollowUpKind = "PAYMENT" | "DEPOSIT" | "DUPLICATE";

export type RefundFollowUpStatus =
  | "TRACKING"
  | "NEEDS_DETAILS"
  | "DETAILS_SENT"
  | "PROCESSED"
  | "FAILED";

/** A refund Paystack has not paid out yet. Payer fields come back for admins only. */
export interface RefundFollowUp {
  id: number;
  kind: RefundFollowUpKind;
  status: RefundFollowUpStatus;
  amount: number;
  bookingId: number | null;
  propertyTitle: string | null;
  refundId: string | null;
  bankName: string | null;
  accountName: string | null;
  accountLast4: string | null;
  failureReason: string | null;
  createdAt: string;
  detailsRequestedAt: string | null;
  detailsSentAt: string | null;
  payerId: number | null;
  payerName: string | null;
  payerEmail: string | null;
}

export interface RefundBank {
  code: string;
  name: string;
}

export interface ResolvedRefundAccount {
  accountName: string;
  /** Whether the bank's name for the account matches yours, which Paystack requires. */
  matchesYou: boolean;
}

export interface RefundResult<TValue> {
  data: TValue;
  message?: string;
}

// === Helpers

function unwrap(payload: unknown): unknown {
  return payload !== null && typeof payload === "object" && "data" in payload
    ? payload.data
    : null;
}

function isRefundFollowUp(value: unknown): value is RefundFollowUp {
  return (
    value !== null &&
    typeof value === "object" &&
    "id" in value &&
    typeof value.id === "number" &&
    "status" in value &&
    typeof value.status === "string"
  );
}

function isRefundBank(value: unknown): value is RefundBank {
  return (
    value !== null &&
    typeof value === "object" &&
    "code" in value &&
    typeof value.code === "string" &&
    "name" in value &&
    typeof value.name === "string"
  );
}

function isResolvedRefundAccount(
  value: unknown,
): value is ResolvedRefundAccount {
  return (
    value !== null &&
    typeof value === "object" &&
    "accountName" in value &&
    typeof value.accountName === "string" &&
    "matchesYou" in value &&
    typeof value.matchesYou === "boolean"
  );
}

async function getList(
  path: string,
  fallback: string,
): Promise<RefundResult<RefundFollowUp[]>> {
  try {
    const response = await apiRequest(path);
    const payload: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      return { data: [], message: resolveApiError(payload, fallback) };
    }

    const data = unwrap(payload);
    return Array.isArray(data)
      ? { data: data.filter(isRefundFollowUp) }
      : { data: [], message: fallback };
  } catch {
    return { data: [], message: fallback };
  }
}

async function postAccount(
  path: string,
  bankCode: string,
  accountNumber: string,
): Promise<{ ok: boolean; payload: unknown }> {
  const response = await apiRequest(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ bankCode, accountNumber }),
  });
  return { ok: response.ok, payload: await response.json().catch(() => null) };
}

// === Requests

/** Refunds waiting on your bank account before Paystack can send them. */
export function getWaitingRefunds(): Promise<RefundResult<RefundFollowUp[]>> {
  return getList("/api/refunds/waiting", "Your refunds could not be loaded.");
}

/** Refunds stuck on the payer or refused by Paystack, for admins. */
export function getRefundsNeedingAttention(): Promise<
  RefundResult<RefundFollowUp[]>
> {
  return getList(
    "/api/admin/refunds/attention",
    "Refunds needing attention could not be loaded.",
  );
}

export async function getRefundBanks(): Promise<RefundResult<RefundBank[]>> {
  try {
    const response = await apiRequest("/api/refunds/banks");
    const payload: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      return {
        data: [],
        message: resolveApiError(payload, "The bank list could not be loaded."),
      };
    }

    const data = unwrap(payload);
    return Array.isArray(data)
      ? { data: data.filter(isRefundBank) }
      : { data: [], message: "The bank list could not be loaded." };
  } catch {
    return { data: [], message: "The bank list could not be loaded." };
  }
}

/** Shows the name on an account before anything is sent. Saves nothing. */
export async function resolveRefundAccount(
  refundId: number,
  bankCode: string,
  accountNumber: string,
): Promise<RefundResult<ResolvedRefundAccount | null>> {
  try {
    const { ok, payload } = await postAccount(
      `/api/refunds/${refundId}/account/resolve`,
      bankCode,
      accountNumber,
    );

    if (!ok) {
      return {
        data: null,
        message: resolveApiError(payload, "We could not find that account."),
      };
    }

    const data = unwrap(payload);
    return isResolvedRefundAccount(data)
      ? { data }
      : { data: null, message: "We could not find that account." };
  } catch {
    return { data: null, message: "We could not reach the bank right now." };
  }
}

/** Gives Paystack your account so it can send the refund. */
export async function sendRefundToAccount(
  refundId: number,
  bankCode: string,
  accountNumber: string,
): Promise<RefundResult<RefundFollowUp | null>> {
  try {
    const { ok, payload } = await postAccount(
      `/api/refunds/${refundId}/account`,
      bankCode,
      accountNumber,
    );

    if (!ok) {
      return {
        data: null,
        message: resolveApiError(payload, "Your refund could not be sent."),
      };
    }

    const data = unwrap(payload);
    return isRefundFollowUp(data)
      ? { data }
      : { data: null, message: "Your refund could not be sent." };
  } catch {
    return { data: null, message: "We could not reach Paystack right now." };
  }
}
