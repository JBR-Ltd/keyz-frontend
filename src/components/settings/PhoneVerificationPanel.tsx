"use client";

import { Phone } from "lucide-react";
import { useEffect, useState, type ReactElement } from "react";
import { AsyncButtonContent } from "@/components/ui/async-button-content";
import { useToast } from "@/components/ui/toast";
import {
  confirmPhoneCode,
  sendPhoneCode,
  type AuthenticatedUser,
} from "@/lib/account";

// Matches the backend's wait between codes
const RESEND_WAIT_SECONDS = 60;

const inputClassName =
  "mt-2 min-h-14 w-full rounded-lg border border-border bg-bg px-4 py-3 font-body text-base text-[var(--color-text)] outline-none transition-all duration-200 ease-in-out placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/50";

const primaryButtonClassName =
  "flex min-h-12 items-center gap-2 rounded-full bg-accent px-6 py-3 font-body text-sm font-medium text-primary transition-all duration-200 ease-in-out hover:bg-primary hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60";

const secondaryButtonClassName =
  "min-h-12 rounded-full border border-primary/30 px-6 py-3 font-body text-sm font-medium text-primary transition-all duration-200 ease-in-out hover:bg-primary/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60";

type Stage = "idle" | "number" | "code";

interface PhoneVerificationPanelProps {
  compact: boolean;
  onVerified: (user: AuthenticatedUser) => void;
  user: AuthenticatedUser | null;
}

/**
 * A phone number is only saved once the person types back the code texted to it,
 * so nobody can put someone else's number on their account.
 */
export default function PhoneVerificationPanel({
  compact,
  onVerified,
  user,
}: PhoneVerificationPanelProps): ReactElement {
  const { notify } = useToast();
  const [stage, setStage] = useState<Stage>("idle");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const isVerified = Boolean(user?.phone) && user?.phoneVerified === true;

  useEffect(() => {
    if (resendIn <= 0) return;

    const timer = window.setTimeout(
      () => setResendIn((left) => left - 1),
      1000,
    );

    return () => window.clearTimeout(timer);
  }, [resendIn]);

  const startNumber = (): void => {
    setPhone(isVerified ? "" : (user?.phone ?? ""));
    setStage("number");
  };

  const cancel = (): void => {
    setStage("idle");
    setCode("");
  };

  const sendCode = async (): Promise<void> => {
    setIsSending(true);
    const result = await sendPhoneCode(phone.trim());
    setIsSending(false);

    if (!result.success) {
      notify({
        title: "Code not sent",
        description: result.message,
        variant: "error",
      });
      return;
    }

    setCode("");
    setStage("code");
    setResendIn(RESEND_WAIT_SECONDS);
    notify({
      title: "Code sent",
      description: `Check your texts on ${phone.trim()}.`,
      variant: "success",
    });
  };

  const confirm = async (): Promise<void> => {
    setIsConfirming(true);
    const result = await confirmPhoneCode(code.trim());
    setIsConfirming(false);

    if (!result.success || !result.user) {
      notify({
        title: "Not verified",
        description: result.message,
        variant: "error",
      });
      return;
    }

    onVerified(result.user);
    setStage("idle");
    setPhone("");
    setCode("");
    notify({ title: "Phone number verified", variant: "success" });
  };

  return (
    <div
      className={`min-w-0 rounded-xl border border-border bg-bg md:col-span-2 ${
        compact ? "p-4" : "p-5"
      }`}
    >
      <span className="flex items-center gap-2 font-body text-xs font-medium uppercase tracking-[0.14em] text-muted">
        <Phone size={14} />
        Phone
      </span>

      {stage === "idle" ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="block break-words font-body text-base font-semibold text-primary">
              {user?.phone ?? "Not set"}
            </span>
            {user?.phone ? (
              <span
                className={`mt-1 block font-body text-xs font-medium ${
                  isVerified ? "text-accent-alt" : "text-muted"
                }`}
              >
                {isVerified ? "Verified" : "Not verified yet"}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={startNumber}
            className={secondaryButtonClassName}
          >
            {!user?.phone
              ? "Add number"
              : isVerified
                ? "Change number"
                : "Verify number"}
          </button>
        </div>
      ) : null}

      {stage === "number" ? (
        <form
          className="mt-3"
          onSubmit={(event) => {
            event.preventDefault();
            void sendCode();
          }}
        >
          <label className="block font-body text-sm text-muted">
            We will text a code to this number to confirm it is yours.
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="0803 123 4567"
              className={inputClassName}
            />
          </label>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={isSending || phone.trim().length === 0}
              aria-busy={isSending}
              className={primaryButtonClassName}
            >
              <AsyncButtonContent isPending={isSending} pendingLabel="Sending…">
                Text me a code
              </AsyncButtonContent>
            </button>
            <button
              type="button"
              onClick={cancel}
              className={secondaryButtonClassName}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {stage === "code" ? (
        <form
          className="mt-3"
          onSubmit={(event) => {
            event.preventDefault();
            void confirm();
          }}
        >
          <label className="block font-body text-sm text-muted">
            Enter the 6-digit code we texted to {phone.trim()}.
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={8}
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, ""))
              }
              placeholder="123456"
              className={`${inputClassName} tracking-[0.3em]`}
            />
          </label>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={isConfirming || code.length < 4}
              aria-busy={isConfirming}
              className={primaryButtonClassName}
            >
              <AsyncButtonContent
                isPending={isConfirming}
                pendingLabel="Checking…"
              >
                Verify
              </AsyncButtonContent>
            </button>
            <button
              type="button"
              onClick={() => void sendCode()}
              disabled={resendIn > 0 || isSending}
              className={secondaryButtonClassName}
            >
              {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend code"}
            </button>
            <button
              type="button"
              onClick={() => setStage("number")}
              className="min-h-12 px-2 font-body text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              Use a different number
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
