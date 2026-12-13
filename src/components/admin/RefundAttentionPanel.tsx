"use client";

import { useEffect, useState, type ReactElement } from "react";
import { AlertTriangle } from "lucide-react";
import PropertyPrice from "@/components/property/PropertyPrice";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";
import { getRefundsNeedingAttention, type RefundFollowUp } from "@/lib/refunds";

// === Component

/**
 * Refunds Paystack has not paid out that need a person: waiting on the tenant's
 * bank account, or refused, which puts the money back in Rello's balance.
 * Renders nothing when there are none.
 */
export default function RefundAttentionPanel(): ReactElement | null {
  const [refunds, setRefunds] = useState<RefundFollowUp[]>([]);
  const [hasLoaded, setHasLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const result = await getRefundsNeedingAttention();
      if (!active || result.message) return;
      setRefunds(result.data);
      setHasLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  useLiveRefresh(
    async () => {
      const result = await getRefundsNeedingAttention();
      if (!result.message) setRefunds(result.data);
    },
    { enabled: hasLoaded, intervalMs: 60_000 },
  );

  if (refunds.length === 0) return null;

  return (
    <section className="mt-10 rounded-lg border-2 border-red-200 bg-red-50 p-6 shadow-sm sm:p-8">
      <div className="flex items-center gap-3">
        <AlertTriangle size={20} className="text-red-700" aria-hidden="true" />
        <p className="font-accent text-xs font-bold uppercase tracking-[0.25em] text-red-800">
          Refunds needing attention
        </p>
      </div>
      <p className="mt-2 max-w-3xl font-body text-sm leading-6 text-muted">
        Waiting on the tenant means Paystack needs their bank account; they have
        been asked. Refused means the money is back in the Paystack balance and
        must be sent by hand from the Paystack dashboard.
      </p>

      <ul className="mt-5 divide-y divide-red-200">
        {refunds.map((refund) => (
          <li
            key={refund.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3"
          >
            <div className="min-w-0">
              <p className="font-body text-sm font-bold text-primary">
                {refund.payerName ?? "Tenant"}{" "}
                <span className="font-normal text-muted">
                  {refund.payerEmail}
                </span>
              </p>
              <p className="font-body text-xs text-muted">
                {refund.propertyTitle ?? "Booking"} · Paystack refund{" "}
                {refund.refundId} ·{" "}
                {refund.kind === "DEPOSIT" ? "Deposit" : "Refund"}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-lg font-bold text-primary">
                <PropertyPrice value={refund.amount} />
              </span>
              <span
                className={`rounded-full px-3 py-1 font-body text-xs font-bold ${
                  refund.status === "FAILED"
                    ? "bg-red-700 text-white"
                    : "bg-accent/20 text-primary"
                }`}
              >
                {refund.status === "FAILED"
                  ? "Refused, send by hand"
                  : "Waiting on tenant"}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
