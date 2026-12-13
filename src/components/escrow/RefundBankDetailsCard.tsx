"use client";

import { useEffect, useState, type ReactElement } from "react";
import { Landmark, Loader2 } from "lucide-react";
import BankPicker from "@/components/ui/bank-picker";
import PropertyPrice from "@/components/property/PropertyPrice";
import { useToast } from "@/components/ui/toast";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";
import {
  getRefundBanks,
  getWaitingRefunds,
  resolveRefundAccount,
  sendRefundToAccount,
  type RefundBank,
  type RefundFollowUp,
  type ResolvedRefundAccount,
} from "@/lib/refunds";

// === Component

/**
 * Asks for a bank account when Paystack cannot send a refund back on its own.
 *
 * A refund on a bank transfer payment stalls when the bank never told Paystack which
 * account the money came from. Renders nothing unless one of yours is waiting.
 */
export default function RefundBankDetailsCard(): ReactElement | null {
  const [refunds, setRefunds] = useState<RefundFollowUp[]>([]);
  const [banks, setBanks] = useState<RefundBank[]>([]);
  const [hasLoaded, setHasLoaded] = useState(false);

  const load = async (): Promise<void> => {
    const result = await getWaitingRefunds();
    if (result.message) return;
    setRefunds(result.data);
    setHasLoaded(true);
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      const result = await getWaitingRefunds();
      if (!active || result.message) return;
      setRefunds(result.data);
      setHasLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  // The bank list is only fetched once a refund is actually waiting
  const isWaiting = refunds.length > 0;
  useEffect(() => {
    if (!isWaiting || banks.length > 0) return;
    let active = true;
    void (async () => {
      const result = await getRefundBanks();
      if (active) setBanks(result.data);
    })();
    return () => {
      active = false;
    };
  }, [isWaiting, banks.length]);

  useLiveRefresh(load, { enabled: hasLoaded, intervalMs: 60_000 });

  if (!isWaiting) return null;

  return (
    <section className="mb-6 rounded-lg border-2 border-accent bg-accent/10 p-6 shadow-sm sm:p-8">
      <div className="flex items-start gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
          <Landmark size={20} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="font-accent text-xs font-bold uppercase tracking-[0.25em] text-accent-alt">
            Action needed
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold text-primary">
            Add your bank account to receive your money
          </h2>
          <p className="mt-2 max-w-2xl font-body text-sm leading-6 text-muted">
            You paid by bank transfer, and your bank did not tell Paystack which
            account the money came from, so it has nowhere to send it back. Add
            an account in your own name and it goes out straight away.
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-4">
        {refunds.map((refund) => (
          <RefundAccountForm
            key={refund.id}
            refund={refund}
            banks={banks}
            onSent={() =>
              setRefunds((current) =>
                current.filter((item) => item.id !== refund.id),
              )
            }
          />
        ))}
      </div>
    </section>
  );
}

// === Form

interface RefundAccountFormProps {
  banks: RefundBank[];
  onSent: () => void;
  refund: RefundFollowUp;
}

function RefundAccountForm({
  banks,
  onSent,
  refund,
}: RefundAccountFormProps): ReactElement {
  const { notify } = useToast();
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [resolved, setResolved] = useState<ResolvedRefundAccount | null>(null);
  const [error, setError] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const isComplete = bankCode !== "" && accountNumber.length === 10;
  const label =
    refund.kind === "DEPOSIT" ? "Deposit to return" : "Refund to receive";

  const resetCheck = (): void => {
    setResolved(null);
    setError("");
  };

  const handleCheck = async (): Promise<void> => {
    setIsChecking(true);
    setError("");
    const result = await resolveRefundAccount(
      refund.id,
      bankCode,
      accountNumber,
    );
    setIsChecking(false);

    if (!result.data) {
      setError(result.message ?? "We could not find that account.");
      return;
    }
    setResolved(result.data);
  };

  const handleSend = async (): Promise<void> => {
    setIsSending(true);
    setError("");
    const result = await sendRefundToAccount(
      refund.id,
      bankCode,
      accountNumber,
    );
    setIsSending(false);

    if (!result.data) {
      setError(result.message ?? "Your refund could not be sent.");
      return;
    }

    notify({
      title: "Your money is on its way",
      description: `Paystack is sending it to ${result.data.bankName ?? "your bank"} account ending ${result.data.accountLast4 ?? ""}. It usually arrives within a few working days.`,
      variant: "success",
    });
    onSent();
  };

  return (
    <div className="rounded-lg bg-[var(--color-bg)] p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-body text-sm font-bold text-primary">
          {refund.propertyTitle ?? "Your booking"}
        </p>
        <p className="font-body text-sm text-muted">
          {label}:{" "}
          <span className="font-bold text-primary">
            <PropertyPrice value={refund.amount} />
          </span>
        </p>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="font-body text-sm font-bold text-primary">Bank</span>
          <div className="mt-2">
            <BankPicker
              banks={banks}
              disabled={banks.length === 0}
              placeholder={
                banks.length === 0 ? "Loading banks..." : "Select your bank"
              }
              value={bankCode}
              onChange={(code) => {
                setBankCode(code);
                resetCheck();
              }}
            />
          </div>
        </label>
        <label className="block">
          <span className="font-body text-sm font-bold text-primary">
            Account number
          </span>
          <input
            value={accountNumber}
            onChange={(event) => {
              setAccountNumber(
                event.target.value.replace(/\D/g, "").slice(0, 10),
              );
              resetCheck();
            }}
            inputMode="numeric"
            autoComplete="off"
            placeholder="0123456789"
            className="mt-2 min-h-12 w-full rounded-lg border-2 border-border bg-white px-4 font-body text-base tracking-widest text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/40"
          />
        </label>
      </div>

      {/* The name comes from the bank, so a mistyped digit is caught before anything is sent */}
      {resolved ? (
        <div className="mt-4 rounded-lg bg-surface-soft p-4">
          <p className="font-body text-xs font-medium uppercase tracking-[0.14em] text-muted">
            Account name
          </p>
          <p className="mt-1 font-body text-base font-bold text-primary">
            {resolved.accountName}
          </p>
          {resolved.matchesYou ? null : (
            <p className="mt-2 font-body text-sm text-red-700">
              This account is not in your name. Refunds can only go to an
              account in your own name.
            </p>
          )}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-3 font-body text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-3">
        {resolved?.matchesYou ? (
          <button
            type="button"
            onClick={() => void handleSend()}
            disabled={isSending}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-6 font-body text-sm font-bold text-white transition-colors hover:bg-primary/90 disabled:cursor-wait disabled:opacity-60"
          >
            {isSending ? (
              <Loader2 size={15} className="animate-spin" aria-hidden="true" />
            ) : null}
            {isSending ? "Sending..." : "Send my money here"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void handleCheck()}
            disabled={!isComplete || isChecking}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-accent px-6 font-body text-sm font-bold text-primary transition-colors hover:bg-primary hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isChecking ? (
              <Loader2 size={15} className="animate-spin" aria-hidden="true" />
            ) : null}
            {isChecking ? "Checking..." : "Check account"}
          </button>
        )}
      </div>
    </div>
  );
}
