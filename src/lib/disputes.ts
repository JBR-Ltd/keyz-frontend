"use client";

import { getBrowserSessionMarker } from "@/lib/authSession";

import { apiRequest } from "@/lib/apiRequest";
import type { PartySummary } from "@/lib/bookings";
import { resolveApiError } from "@/lib/errors";

// === Types

export type DisputeStatus =
  | "OPEN"
  | "UNDER_REVIEW"
  | "RESOLVED_FOR_TENANT"
  | "RESOLVED_FOR_HOST"
  | "WITHDRAWN";

export interface Dispute {
  bookingId: number;
  /** What people quote, such as RLO-DSP-7KQ2-M9XD. Never show the id. */
  reference?: string | null;
  createdAt: string | null;
  detail: string | null;
  evidenceUrls: string[];
  id: number;
  propertyTitle: string;
  raisedBy: PartySummary | null;
  reason: string;
  resolutionNote: string | null;
  resolvedAt: string | null;
  status: DisputeStatus;
}

export interface DisputeResult<TValue> {
  data: TValue;
  message?: string;
}

export interface NewDispute {
  bookingId: number;
  detail: string;
  reason: string;
}

// === Guards

function isDispute(value: unknown): value is Dispute {
  return (
    value !== null &&
    typeof value === "object" &&
    "id" in value &&
    typeof value.id === "number" &&
    "reason" in value &&
    typeof value.reason === "string" &&
    "status" in value &&
    typeof value.status === "string"
  );
}

function unwrap(payload: unknown): unknown {
  return payload !== null && typeof payload === "object" && "data" in payload
    ? payload.data
    : null;
}

function getSessionMarker(): string {
  return getBrowserSessionMarker();
}

// === Requests

export async function getMyDisputes(): Promise<DisputeResult<Dispute[]>> {
  const token = getSessionMarker();

  if (!token) {
    return { data: [], message: "Log in to see your disputes." };
  }

  try {
    const response = await apiRequest("/api/disputes/mine", {
      headers: {},
    });
    const payload: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      return {
        data: [],
        message: resolveApiError(payload, "Disputes could not be loaded."),
      };
    }

    const data = unwrap(payload);

    return Array.isArray(data) && data.every(isDispute)
      ? { data }
      : { data: [], message: "Disputes could not be loaded." };
  } catch {
    return { data: [], message: "Disputes could not be loaded." };
  }
}

export async function openDispute(
  dispute: NewDispute,
): Promise<DisputeResult<Dispute | null>> {
  const token = getSessionMarker();

  if (!token) {
    return { data: null, message: "Your session has expired. Log in again." };
  }

  try {
    const response = await apiRequest("/api/disputes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(dispute),
    });
    const payload: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      return {
        data: null,
        message: resolveApiError(payload, "This dispute could not be opened."),
      };
    }

    const data = unwrap(payload);

    return isDispute(data)
      ? { data }
      : { data: null, message: "This dispute could not be opened." };
  } catch {
    return { data: null, message: "This dispute could not be opened." };
  }
}

async function actOnDispute(
  disputeId: number,
  action: "escalate" | "withdraw",
  failureMessage: string,
): Promise<DisputeResult<Dispute | null>> {
  const token = getSessionMarker();

  if (!token) {
    return { data: null, message: "Your session has expired. Log in again." };
  }

  try {
    const response = await apiRequest(`/api/disputes/${disputeId}/${action}`, {
      method: "POST",
      headers: {},
    });
    const payload: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      return { data: null, message: resolveApiError(payload, failureMessage) };
    }

    const data = unwrap(payload);

    return isDispute(data) ? { data } : { data: null, message: failureMessage };
  } catch {
    return { data: null, message: failureMessage };
  }
}

export function escalateDispute(
  disputeId: number,
): Promise<DisputeResult<Dispute | null>> {
  return actOnDispute(
    disputeId,
    "escalate",
    "This could not be sent to Rello.",
  );
}

export function withdrawDispute(
  disputeId: number,
): Promise<DisputeResult<Dispute | null>> {
  return actOnDispute(disputeId, "withdraw", "This could not be withdrawn.");
}

/** Photos or a PDF for the case: up to 10 files of 10MB each, while it is still open. */
export async function addDisputeEvidence(
  disputeId: number,
  file: File,
): Promise<DisputeResult<Dispute | null>> {
  const token = getSessionMarker();
  const failureMessage = "That file could not be added.";

  if (!token) {
    return { data: null, message: "Your session has expired. Log in again." };
  }

  const form = new FormData();
  form.append("file", file);

  try {
    const response = await apiRequest(`/api/disputes/${disputeId}/evidence`, {
      method: "POST",
      headers: {},
      body: form,
    });
    const payload: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      return { data: null, message: resolveApiError(payload, failureMessage) };
    }

    const data = unwrap(payload);

    return isDispute(data) ? { data } : { data: null, message: failureMessage };
  } catch {
    return { data: null, message: failureMessage };
  }
}
