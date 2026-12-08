"use client";

import { AlertTriangle, Scale, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState, type ReactElement } from "react";
import IdentityChecksPanel from "@/components/admin/IdentityChecksPanel";
import PropertyPrice from "@/components/property/PropertyPrice";
import { AsyncButtonContent } from "@/components/ui/async-button-content";
import { StatusBadge } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import {
  getDepositClaims,
  getRiskFlags,
  reviewRiskFlag,
  settleDeposit,
  type RiskFlag,
  type RiskSeverity,
  type RiskStatus,
} from "@/lib/adminRisk";
import type { EscrowEntry } from "@/lib/escrow";
import { EmptyState } from "@/components/ui/empty-state";
import { PhoneTabSelect } from "@/components/ui/phone-tab-select";

// === Constants

const SEVERITY_TONES: Record<RiskSeverity, "accent" | "danger" | "neutral"> = {
  HIGH: "danger",
  MEDIUM: "accent",
  LOW: "neutral",
};

const TYPE_LABELS: Record<string, string> = {
  HIGH_VALUE_PAYMENT: "Large payment",
  REFUND_PATTERN: "Repeated refunds",
  SHARED_PAYOUT_ACCOUNT: "Shared payout account",
  RAPID_CANCELLATION: "Cancelled straight after paying",
  DUE_DILIGENCE_INCOMPLETE: "Due diligence missing",
  REPEATED_REPORTS: "Reported by several people",
  SANCTIONS_PEP_MATCH: "Possible sanctions or PEP match",
  REPEATED_IDENTITY_FAILURES: "Several failed identity checks",
  MANUAL: "Raised by an admin",
};

const FILTERS: { id: RiskStatus | "ALL"; label: string }[] = [
  { id: "OPEN", label: "Open" },
  { id: "ESCALATED", label: "Escalated" },
  { id: "CLEARED", label: "Cleared" },
  { id: "ALL", label: "All" },
];

const PAGE_SIZE = 50;

// === Helpers

function formatMoment(value: string | null): string {
  return value
    ? new Date(value).toLocaleString("en-NG", {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      })
    : "";
}

// === Component

/**
 * The compliance queue. Flags are raised by the system as money moves; a person
 * decides what they mean, and the note they leave is the record the money laundering
 * rules expect us to keep.
 */
export default function AdminRiskPage(): ReactElement {
  const { notify } = useToast();
  const [filter, setFilter] = useState<RiskStatus | "ALL">("OPEN");
  const [flags, setFlags] = useState<RiskFlag[]>([]);
  const [claims, setClaims] = useState<EscrowEntry[]>([]);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [checksOpenFor, setChecksOpenFor] = useState<number | null>(null);
  const [splits, setSplits] = useState<Record<number, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [flagPage, setFlagPage] = useState(0);
  const [flagTotal, setFlagTotal] = useState(0);
  const [isLoadingMoreFlags, setIsLoadingMoreFlags] = useState(false);
  const [isClaimsLoading, setIsClaimsLoading] = useState(true);
  const [claimError, setClaimError] = useState("");
  const [claimsReloadKey, setClaimsReloadKey] = useState(0);
  const [claimPage, setClaimPage] = useState(0);
  const [claimTotal, setClaimTotal] = useState(0);
  const [isLoadingMoreClaims, setIsLoadingMoreClaims] = useState(false);
  const flagGeneration = useRef(0);
  const claimGeneration = useRef(0);
  const flagPaginationPending = useRef(false);
  const claimPaginationPending = useRef(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const generation = ++flagGeneration.current;
    flagPaginationPending.current = false;

    const loadFlags = async (): Promise<void> => {
      setIsLoading(true);
      setIsLoadingMoreFlags(false);
      setLoadError("");
      const flagResult = await getRiskFlags(
        filter === "ALL" ? undefined : filter,
        0,
        PAGE_SIZE,
        controller.signal,
      );
      if (!active || generation !== flagGeneration.current) {
        return;
      }

      setFlags(flagResult.data);
      setFlagPage(0);
      setFlagTotal(flagResult.total ?? flagResult.data.length);
      setLoadError(flagResult.message ?? "");
      setIsLoading(false);
    };

    void loadFlags();

    return () => {
      active = false;
      controller.abort();
      flagGeneration.current = generation + 1;
    };
  }, [filter, reloadKey]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const generation = ++claimGeneration.current;
    claimPaginationPending.current = false;

    const loadClaims = async (): Promise<void> => {
      setIsClaimsLoading(true);
      setIsLoadingMoreClaims(false);
      setClaimError("");
      const result = await getDepositClaims(0, PAGE_SIZE, controller.signal);
      if (!active || generation !== claimGeneration.current) return;

      setClaims(result.data);
      setClaimPage(0);
      setClaimTotal(result.total ?? result.data.length);
      setClaimError(result.message ?? "");
      setIsClaimsLoading(false);
    };

    void loadClaims();

    return () => {
      active = false;
      controller.abort();
      claimGeneration.current = generation + 1;
    };
  }, [claimsReloadKey]);

  const loadMoreFlags = async (): Promise<void> => {
    if (flagPaginationPending.current || isLoading || flags.length >= flagTotal)
      return;
    const generation = flagGeneration.current;
    const controller = new AbortController();
    flagPaginationPending.current = true;
    setIsLoadingMoreFlags(true);
    const result = await getRiskFlags(
      filter === "ALL" ? undefined : filter,
      flagPage + 1,
      PAGE_SIZE,
      controller.signal,
    );
    if (generation !== flagGeneration.current) return;
    flagPaginationPending.current = false;
    setIsLoadingMoreFlags(false);
    if (result.message) {
      notify({
        title: "More risk flags could not load",
        description: result.message,
        variant: "error",
      });
      return;
    }
    setFlags((current) => {
      const byId = new Map(current.map((flag) => [flag.id, flag]));
      for (const flag of result.data) byId.set(flag.id, flag);
      return Array.from(byId.values());
    });
    setFlagTotal(result.total ?? flagTotal);
    setFlagPage((current) => current + 1);
  };

  const loadMoreClaims = async (): Promise<void> => {
    if (
      claimPaginationPending.current ||
      isClaimsLoading ||
      claims.length >= claimTotal
    )
      return;
    const generation = claimGeneration.current;
    const controller = new AbortController();
    claimPaginationPending.current = true;
    setIsLoadingMoreClaims(true);
    const result = await getDepositClaims(
      claimPage + 1,
      PAGE_SIZE,
      controller.signal,
    );
    if (generation !== claimGeneration.current) return;
    claimPaginationPending.current = false;
    setIsLoadingMoreClaims(false);
    if (result.message) {
      notify({
        title: "More deposit claims could not load",
        description: result.message,
        variant: "error",
      });
      return;
    }
    setClaims((current) => {
      const byId = new Map(current.map((claim) => [claim.id, claim]));
      for (const claim of result.data) byId.set(claim.id, claim);
      return Array.from(byId.values());
    });
    setClaimTotal(result.total ?? claimTotal);
    setClaimPage((current) => current + 1);
  };

  const review = async (
    flag: RiskFlag,
    status: "CLEARED" | "ESCALATED",
  ): Promise<void> => {
    const note = notes[flag.id] ?? "";

    if (note.trim().length < 5) {
      notify({
        title: "Write what you found",
        description: "The note is the record that this was looked at.",
        variant: "error",
      });
      return;
    }

    setBusyKey(`flag:${flag.id}:${status}`);
    const result = await reviewRiskFlag(flag.id, status, note).finally(() =>
      setBusyKey(null),
    );

    if (!result.data) {
      notify({
        title: "Not saved",
        description: result.message ?? "Try again in a moment.",
        variant: "error",
      });
      return;
    }

    notify({
      title: status === "CLEARED" ? "Flag cleared" : "Flag escalated",
      description: "The risk queue has been updated with this decision.",
      variant: "success",
    });
    setReloadKey((current) => current + 1);
  };

  const settle = async (claim: EscrowEntry): Promise<void> => {
    const held = claim.depositAmount ?? 0;
    const entered = Number(splits[claim.id] ?? "");

    if (!Number.isFinite(entered) || entered < 0 || entered > held) {
      notify({
        title: "Check the amount",
        description: `Return between 0 and ${held.toLocaleString("en-NG")}.`,
        variant: "error",
      });
      return;
    }

    const note = notes[claim.id] ?? "";

    if (note.trim().length < 5) {
      notify({
        title: "Say why",
        description: "Both sides are told the outcome.",
        variant: "error",
      });
      return;
    }

    setBusyKey(`claim:${claim.id}:settle`);
    const result = await settleDeposit(claim.id, entered, note).finally(() =>
      setBusyKey(null),
    );

    if (!result.data) {
      notify({
        title: "Not settled",
        description: result.message ?? "Try again in a moment.",
        variant: "error",
      });
      return;
    }

    notify({
      title: "Deposit settled",
      description: "Both parties can now see the settlement outcome.",
      variant: "success",
    });
    setClaimsReloadKey((current) => current + 1);
    setReloadKey((current) => current + 1);
  };

  return (
    <main className="min-h-screen overflow-x-hidden px-5 py-12 sm:px-8 lg:px-10 lg:py-16 xl:px-14">
      <header>
        <p className="font-accent text-xs font-bold uppercase tracking-[0.25em] text-accent-alt">
          Compliance
        </p>
        <h1 className="mt-3 font-display text-4xl font-bold text-primary">
          Risk and deposits
        </h1>
        <p className="mt-3 max-w-2xl font-body text-sm leading-6 text-muted">
          Flags are raised automatically as money moves. Clearing or escalating
          one is a decision a person makes, and the note is what makes it a
          record. Never tell a customer that a flag exists.
        </p>
      </header>

      <section className="mt-8">
        <PhoneTabSelect
          ariaLabel="Risk flag status"
          value={filter}
          options={FILTERS.map((item) => ({ value: item.id, label: item.label }))}
          onChange={setFilter}
        />
        <div
          className="hidden flex-wrap gap-2 sm:flex"
          role="tablist"
          aria-label="Risk flag status"
        >
          {FILTERS.map((item) => {
            const active = filter === item.id;

            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (!active) setFilter(item.id);
                }}
                className={
                  active
                    ? "inline-flex min-h-11 items-center rounded-full bg-primary px-4 font-body text-sm font-bold text-white"
                    : "inline-flex min-h-11 items-center rounded-full px-4 font-body text-sm font-bold text-muted hover:bg-primary/5 hover:text-primary"
                }
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {loadError ? (
          <p className="mt-6 rounded-lg border border-red-500/30 bg-bg px-4 py-3 font-body text-sm font-bold text-red-700">
            {loadError}
          </p>
        ) : null}

        {isLoading ? (
          <p className="mt-8 font-body text-sm text-muted">Loading...</p>
        ) : flags.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="No flags here"
            description="Flags are raised automatically as money moves and identities are checked."
            className="mt-8"
          />
        ) : (
          <ul className="mt-6 grid gap-4">
            {flags.map((flag) => (
              <li
                key={flag.id}
                className="rounded-2xl border border-border bg-bg p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        tone={SEVERITY_TONES[flag.severity]}
                        size="sm"
                      >
                        {flag.severity}
                      </StatusBadge>
                      <span className="font-body text-sm font-bold text-primary">
                        {TYPE_LABELS[flag.type] ?? flag.type}
                      </span>
                      <span className="font-body text-xs text-muted">
                        {formatMoment(flag.createdAt)}
                      </span>
                    </div>
                    <p className="mt-2 font-body text-sm leading-6 text-muted">
                      {flag.detail}
                    </p>
                    <p className="mt-2 font-body text-xs text-muted">
                      {flag.userName ?? "Unknown"}
                      {flag.userEmail ? ` · ${flag.userEmail}` : ""}
                      {flag.propertyTitle ? ` · ${flag.propertyTitle}` : ""}
                      {flag.bookingReference ? ` · ${flag.bookingReference}` : ""}
                    </p>
                    {flag.userId !== null ? (
                      <button
                        type="button"
                        onClick={() =>
                          setChecksOpenFor((current) =>
                            current === flag.id ? null : flag.id,
                          )
                        }
                        aria-expanded={checksOpenFor === flag.id}
                        className="mt-3 inline-flex min-h-9 items-center rounded-full border border-primary/15 px-3 font-body text-xs font-bold text-primary hover:bg-primary/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        {checksOpenFor === flag.id
                          ? "Hide identity checks"
                          : "Show identity checks"}
                      </button>
                    ) : null}
                  </div>
                  {flag.amount ? (
                    <p className="font-display text-xl font-bold text-primary">
                      <PropertyPrice value={flag.amount} />
                    </p>
                  ) : null}
                </div>

                {checksOpenFor === flag.id && flag.userId !== null ? (
                  <div className="mt-4">
                    <IdentityChecksPanel userId={flag.userId} />
                  </div>
                ) : null}

                {flag.status === "OPEN" ? (
                  <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-center">
                    <input
                      value={notes[flag.id] ?? ""}
                      onChange={(event) =>
                        setNotes((current) => ({
                          ...current,
                          [flag.id]: event.target.value,
                        }))
                      }
                      placeholder="What did you find?"
                      className="min-h-11 w-full rounded-lg border border-border bg-bg px-4 font-body text-sm text-primary outline-none placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/30"
                    />
                    <button
                      type="button"
                      onClick={() => void review(flag, "CLEARED")}
                      disabled={
                        busyKey?.startsWith(`flag:${flag.id}:`) ?? false
                      }
                      aria-busy={busyKey === `flag:${flag.id}:CLEARED`}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-primary/15 px-4 font-body text-sm font-bold text-primary hover:bg-primary/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-wait disabled:opacity-60"
                    >
                      <AsyncButtonContent
                        isPending={busyKey === `flag:${flag.id}:CLEARED`}
                        pendingLabel="Clearing risk flag…"
                      >
                        Clear
                      </AsyncButtonContent>
                    </button>
                    <button
                      type="button"
                      onClick={() => void review(flag, "ESCALATED")}
                      disabled={
                        busyKey?.startsWith(`flag:${flag.id}:`) ?? false
                      }
                      aria-busy={busyKey === `flag:${flag.id}:ESCALATED`}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-red-700 px-4 font-body text-sm font-bold text-white hover:bg-red-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-wait disabled:opacity-60"
                    >
                      <AsyncButtonContent
                        isPending={busyKey === `flag:${flag.id}:ESCALATED`}
                        pendingLabel="Escalating risk flag…"
                      >
                        <AlertTriangle size={15} />
                        Escalate
                      </AsyncButtonContent>
                    </button>
                  </div>
                ) : (
                  <p className="mt-4 rounded-lg bg-surface-soft p-4 font-body text-sm leading-6 text-primary">
                    {flag.status === "CLEARED" ? "Cleared" : "Escalated"} by{" "}
                    {flag.reviewedBy ?? "an admin"} on{" "}
                    {formatMoment(flag.reviewedAt)}: {flag.reviewNote}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
        {!isLoading && !loadError && flags.length < flagTotal ? (
          <button
            type="button"
            disabled={isLoadingMoreFlags}
            aria-busy={isLoadingMoreFlags}
            onClick={() => void loadMoreFlags()}
            className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-primary/15 px-5 font-body text-sm font-bold text-primary hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60"
          >
            <AsyncButtonContent
              isPending={isLoadingMoreFlags}
              pendingLabel="Loading more risk flags…"
            >
              {`Load more flags (${flagTotal - flags.length} remaining)`}
            </AsyncButtonContent>
          </button>
        ) : null}
      </section>

      <section className="mt-12">
        <h2 className="font-display text-3xl font-bold text-primary">
          Deposit claims
        </h2>
        <p className="mt-2 max-w-2xl font-body text-sm leading-6 text-muted">
          A host has claimed against a deposit. Decide how much goes back to the
          tenant; the rest is paid to the host. Fair wear and tear is not
          damage, and a claim without evidence is not a claim.
        </p>

        {isClaimsLoading ? (
          <p className="mt-6 font-body text-sm text-muted" role="status">
            Loading deposit claims...
          </p>
        ) : claimError ? (
          <div className="mt-6 rounded-lg border border-red-500/30 bg-bg px-4 py-3">
            <p className="font-body text-sm text-red-700">{claimError}</p>
            <button
              type="button"
              onClick={() => setClaimsReloadKey((current) => current + 1)}
              className="mt-3 font-body text-sm font-bold text-primary focus-visible:outline focus-visible:outline-accent"
            >
              Retry deposit claims
            </button>
          </div>
        ) : claims.length === 0 ? (
          <EmptyState
            icon={Scale}
            title="No deposit claims waiting"
            description="When a host claims against a deposit, you decide the split here."
            className="mt-6"
          />
        ) : (
          <ul className="mt-6 grid gap-4">
            {claims.map((claim) => (
              <li
                key={claim.id}
                className="rounded-2xl border border-border bg-bg p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-body text-sm font-bold text-primary">
                      {claim.propertyTitle}
                    </p>
                    <p className="mt-1 font-body text-xs text-muted">
                      {claim.tenant?.name ?? "Tenant"} and{" "}
                      {claim.host?.name ?? "host"} · booking {claim.bookingId}
                    </p>
                    <p className="mt-3 font-body text-sm leading-6 text-primary">
                      &ldquo;{claim.depositClaimNote}&rdquo;
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-body text-xs text-muted">Deposit held</p>
                    <p className="font-display text-xl font-bold text-primary">
                      <PropertyPrice value={claim.depositAmount ?? 0} />
                    </p>
                    <p className="mt-1 font-body text-xs text-muted">
                      Claimed{" "}
                      <PropertyPrice value={claim.depositClaimAmount ?? 0} />
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-center">
                  <label className="block">
                    <span className="sr-only">Amount back to the tenant</span>
                    <input
                      type="number"
                      min="0"
                      max={claim.depositAmount ?? 0}
                      value={splits[claim.id] ?? ""}
                      onChange={(event) =>
                        setSplits((current) => ({
                          ...current,
                          [claim.id]: event.target.value,
                        }))
                      }
                      placeholder="Back to tenant"
                      className="min-h-11 w-full rounded-lg border border-border bg-bg px-4 font-body text-sm text-primary outline-none placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/30"
                    />
                  </label>
                  <input
                    value={notes[claim.id] ?? ""}
                    onChange={(event) =>
                      setNotes((current) => ({
                        ...current,
                        [claim.id]: event.target.value,
                      }))
                    }
                    placeholder="What you decided, and why"
                    className="min-h-11 w-full rounded-lg border border-border bg-bg px-4 font-body text-sm text-primary outline-none placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/30"
                  />
                  <button
                    type="button"
                    onClick={() => void settle(claim)}
                    disabled={busyKey === `claim:${claim.id}:settle`}
                    aria-busy={busyKey === `claim:${claim.id}:settle`}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 font-body text-sm font-bold text-white hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-wait disabled:opacity-60"
                  >
                    <AsyncButtonContent
                      isPending={busyKey === `claim:${claim.id}:settle`}
                      pendingLabel="Settling deposit claim…"
                    >
                      Settle
                    </AsyncButtonContent>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {!isClaimsLoading && !claimError && claims.length < claimTotal ? (
          <button
            type="button"
            disabled={isLoadingMoreClaims}
            onClick={() => void loadMoreClaims()}
            className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-primary/15 px-5 font-body text-sm font-bold text-primary hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60"
          >
            aria-busy={isLoadingMoreClaims}
            <AsyncButtonContent
              isPending={isLoadingMoreClaims}
              pendingLabel="Loading more deposit claims…"
            >
              {`Load more claims (${claimTotal - claims.length} remaining)`}
            </AsyncButtonContent>
          </button>
        ) : null}
      </section>
    </main>
  );
}
