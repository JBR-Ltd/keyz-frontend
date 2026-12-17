"use client";

// Shared by landlords and agents. Everything here is scoped by the caller token,
// so the screen is identical for either role.

import { useEffect, useMemo, useState, type ReactElement } from "react";
import {
  Award,
  CheckCircle2,
  MessageSquareText,
  PenLine,
  Send,
  Sparkles,
  Star,
} from "lucide-react";
import { AsyncButtonContent } from "@/components/ui/async-button-content";
import { useToast } from "@/components/ui/toast";
import RatingsPageSkeleton from "@/components/reviews/RatingsPageSkeleton";
import { getAllHostBookings, type Booking } from "@/lib/bookings";
import {
  getReviewsAboutMe,
  getReviewsIWrote,
  replyToReview,
  submitReview,
  type Review,
} from "@/lib/reviews";
import { EmptyState } from "@/components/ui/empty-state";

const TENANT_PROMPTS = [
  "Did they treat the property well?",
  "Was communication clear throughout?",
  "Would you rent to them again?",
];

function formatScore(value: number): string {
  return value.toFixed(1);
}

/** Whether this person already reviewed the stay. Older reviews carry no booking, only the listing. */
function hasReviewed(reviews: Review[], booking: Booking): boolean {
  return reviews.some((review) =>
    review.bookingId != null
      ? review.bookingId === booking.id
      : review.propertyId === booking.propertyId,
  );
}

export default function HostRatingsBoard(): ReactElement {
  const { notify } = useToast();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [written, setWritten] = useState<Review[]>([]);
  const [replyingTo, setReplyingTo] = useState<number | null>(null);
  const [replyText, setReplyText] = useState("");
  const [isReplying, setIsReplying] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [conditionScore, setConditionScore] = useState(5);
  const [conductScore, setConductScore] = useState(5);
  const [comment, setComment] = useState("");

  useEffect(() => {
    let active = true;

    const load = async (): Promise<void> => {
      const [reviewResult, writtenResult, bookingResult] = await Promise.all([
        getReviewsAboutMe(),
        getReviewsIWrote(),
        getAllHostBookings(),
      ]);

      if (!active) {
        return;
      }

      setReviews(reviewResult.data);
      setWritten(writtenResult.data);
      setBookings(bookingResult.data);
      if (bookingResult.message)
        notify({
          title: "Bookings could not be loaded",
          description: bookingResult.message,
          variant: "error",
        });
      setIsLoading(false);
    };

    void load();

    return () => {
      active = false;
    };
  }, [notify]);

  const averageRating = useMemo(() => {
    if (reviews.length === 0) {
      return 0;
    }

    return (
      reviews.reduce((total, review) => total + review.rating, 0) /
      reviews.length
    );
  }, [reviews]);

  /** A tenant can be rated once their stay is complete and has not been rated yet. */
  const reviewableStay = useMemo(
    () =>
      bookings.find(
        (booking) =>
          booking.status === "COMPLETED" && !hasReviewed(written, booking),
      ) ?? null,
    [bookings, written],
  );

  const handleReply = async (review: Review): Promise<void> => {
    const text = replyText.trim();

    if (!text) {
      return;
    }

    setIsReplying(true);
    const result = await replyToReview(review.id, text).finally(() =>
      setIsReplying(false),
    );

    if (!result.data) {
      notify({
        title: "Reply not posted",
        description: result.message ?? "Try again in a moment.",
        variant: "error",
      });
      return;
    }

    const updated = result.data;

    setReviews((current) =>
      current.map((item) => (item.id === updated.id ? updated : item)),
    );
    setReplyingTo(null);
    setReplyText("");
    notify({ title: "Reply posted", variant: "success" });
  };

  const handleSubmit = async (): Promise<void> => {
    if (!reviewableStay) {
      return;
    }

    setIsSending(true);
    const result = await submitReview({
      bookingId: reviewableStay.id,
      conditionRating: conditionScore,
      conductRating: conductScore,
      comment: comment.trim(),
    }).finally(() => setIsSending(false));

    if (!result.data) {
      notify({
        title: "Review not sent",
        description: result.message ?? "Try again in a moment.",
        variant: "error",
      });
      return;
    }

    setWritten((current) => [result.data as Review, ...current]);
    setComment("");
    setConditionScore(5);
    setConductScore(5);
    notify({
      title: "Tenant rated",
      description:
        "It stays hidden until your tenant reviews you too, or the 14-day window closes.",
      variant: "success",
    });
  };

  const derivedScore = (conditionScore + conductScore) / 2;
  const completedStays = bookings.filter(
    (booking) => booking.status === "COMPLETED",
  ).length;

  if (isLoading) {
    return <RatingsPageSkeleton />;
  }

  return (
    <main className="min-h-screen overflow-x-hidden px-5 py-10 sm:px-8 lg:px-10 lg:py-14 xl:px-14">
      <section className="grid gap-6 xl:grid-cols-[25rem_1fr]">
        <aside className="rounded-lg bg-[var(--color-bg)] p-6 text-primary shadow-sm sm:p-8">
          <p className="font-accent text-xs font-bold uppercase tracking-[0.3em] text-accent-alt">
            Host reputation
          </p>
          <div className="mt-8 flex items-end gap-4">
            <p className="font-display text-7xl font-bold leading-none">
              {reviews.length ? formatScore(averageRating) : "0.0"}
            </p>
            <div className="pb-2">
              <div className="flex gap-1 text-accent">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Star
                    key={index}
                    size={18}
                    fill={
                      index < Math.round(averageRating)
                        ? "currentColor"
                        : "none"
                    }
                  />
                ))}
              </div>
              <p className="mt-2 font-body text-sm text-muted">
                Average host rating
              </p>
            </div>
          </div>
          <p className="mt-8 font-body text-base leading-7 text-muted">
            Tenant feedback reflects listing accuracy, communication, and the
            quality of every property handover.
          </p>
          <div className="mt-8 grid gap-4">
            {[
              ["Reviews received", String(reviews.length).padStart(2, "0")],
              ["Stays completed", String(completedStays).padStart(2, "0")],
              [
                "Tenants to rate",
                String(reviewableStay ? 1 : 0).padStart(2, "0"),
              ],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex items-center justify-between rounded-lg bg-surface-soft p-4 shadow-sm"
              >
                <span className="font-body text-sm text-muted">{label}</span>
                <span className="font-display text-2xl font-bold text-accent">
                  {value}
                </span>
              </div>
            ))}
          </div>
        </aside>

        <section className="rounded-lg bg-[var(--color-bg)] p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="font-accent text-xs font-bold uppercase tracking-[0.25em] text-primary">
                Rate a tenant
              </p>
              <h1 className="mt-3 font-display text-4xl font-bold leading-[0.95] text-primary sm:text-5xl">
                {isLoading
                  ? "Loading your stays."
                  : reviewableStay
                    ? `Rate ${reviewableStay.tenant?.name ?? "your tenant"}.`
                    : "No tenants to rate right now."}
              </h1>
            </div>
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/10 text-accent-alt shadow-sm">
              <PenLine size={22} />
            </span>
          </div>

          {reviewableStay ? (
            <>
              <div className="mt-8 rounded-lg bg-surface-soft p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-body text-sm font-bold text-primary">
                      {reviewableStay.propertyTitle}
                    </p>
                    <p className="mt-2 font-body text-sm text-muted">
                      Stay completed with{" "}
                      {reviewableStay.tenant?.name ?? "your tenant"}.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 font-display text-3xl font-bold text-primary">
                    <Star
                      size={22}
                      className="text-accent"
                      fill="currentColor"
                    />
                    {formatScore(derivedScore)}
                  </div>
                </div>
              </div>

              <div className="mt-6 space-y-6">
                <div>
                  <label className="font-body text-sm font-bold text-primary">
                    Condition of the property after the stay
                  </label>
                  <p className="mt-1 font-body text-xs text-muted">
                    Was the home left clean and in good repair?
                  </p>
                  <div className="mt-3 grid grid-cols-5 gap-3">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={`condition-${value}`}
                        type="button"
                        onClick={() => setConditionScore(value)}
                        aria-pressed={conditionScore === value}
                        className={`rounded-lg border px-3 py-5 font-display text-3xl font-bold transition-all duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                          conditionScore === value
                            ? "border-transparent bg-accent/10 text-primary shadow-sm"
                            : "border-transparent bg-[var(--color-bg)] text-primary shadow-sm hover:bg-primary/5"
                        }`}
                      >
                        {value}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="font-body text-sm font-bold text-primary">
                    Tenant conduct during the stay
                  </label>
                  <p className="mt-1 font-body text-xs text-muted">
                    Was the tenant communicative, respectful, and reliable?
                  </p>
                  <div className="mt-3 grid grid-cols-5 gap-3">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={`conduct-${value}`}
                        type="button"
                        onClick={() => setConductScore(value)}
                        aria-pressed={conductScore === value}
                        className={`rounded-lg border px-3 py-5 font-display text-3xl font-bold transition-all duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                          conductScore === value
                            ? "border-transparent bg-accent/10 text-primary shadow-sm"
                            : "border-transparent bg-[var(--color-bg)] text-primary shadow-sm hover:bg-primary/5"
                        }`}
                      >
                        {value}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {TENANT_PROMPTS.map((prompt) => (
                  <div
                    key={prompt}
                    className="rounded-lg bg-[var(--color-bg)] p-5 shadow-sm"
                  >
                    <Sparkles size={18} className="text-primary" />
                    <p className="mt-4 font-body text-sm font-bold leading-6 text-primary">
                      {prompt}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-6 rounded-lg bg-surface-soft p-5 shadow-sm">
                <label
                  htmlFor="host-tenant-review"
                  className="font-body text-sm font-bold text-primary"
                >
                  Your review
                </label>
                <textarea
                  id="host-tenant-review"
                  rows={4}
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  placeholder="What should the next host know about this tenant?"
                  className="mt-3 w-full resize-none rounded-lg border border-border bg-bg px-4 py-3 font-body text-sm text-primary outline-none transition-all duration-200 ease-in-out placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/40"
                />
              </div>

              <button
                type="button"
                onClick={() => void handleSubmit()}
                disabled={isSending}
                className="mt-8 flex w-full items-center justify-center gap-2 rounded bg-primary px-5 py-4 font-accent text-xs font-bold uppercase tracking-[0.16em] text-white transition-all duration-200 ease-in-out hover:bg-accent hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-wait disabled:opacity-70"
                aria-busy={isSending}
              >
                <AsyncButtonContent
                  isPending={isSending}
                  pendingLabel="Submitting review…"
                >
                  <Send size={16} />
                  Submit review
                </AsyncButtonContent>
              </button>
            </>
          ) : (
            <p className="mt-8 font-body text-base leading-7 text-muted">
              {isLoading
                ? "Checking which stays are ready to review."
                : "Once a stay is complete you can rate the tenant here."}
            </p>
          )}
        </section>
      </section>

      <section className="mt-8 grid gap-5 md:grid-cols-3">
        {reviews.length === 0 ? (
          isLoading ? (
            <p className="font-body text-sm text-muted">
              Loading your reviews...
            </p>
          ) : (
            <EmptyState
              icon={Star}
              title="No reviews yet"
              description="Tenants can review you after a stay ends. Their reviews appear here, and on your public profile."
              className="md:col-span-3"
            />
          )
        ) : (
          reviews.map((review) => (
            <article
              key={review.id}
              className="rounded-lg bg-[var(--color-bg)] p-5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-4">
                <Award size={22} className="text-primary" />
                <span className="font-display text-3xl font-bold text-primary">
                  {formatScore(review.rating)}
                </span>
              </div>
              <h2 className="mt-5 font-body text-base font-bold text-primary">
                {review.propertyTitle}
              </h2>
              <p className="mt-2 font-body text-sm text-muted">
                {review.reviewer?.name ?? "A tenant"}
              </p>
              <p className="mt-3 flex items-start gap-2 font-body text-sm leading-6 text-muted">
                <CheckCircle2
                  size={15}
                  className="mt-1 shrink-0 text-primary"
                />
                {review.comment ?? "No comment left"}
              </p>
              <p className="mt-4 flex items-center gap-2 font-accent text-xs font-bold uppercase tracking-[0.14em] text-primary">
                <MessageSquareText size={15} />
                {review.direction === "HOST_TO_TENANT"
                  ? "You wrote this"
                  : "Tenant review"}
              </p>
              {review.reply ? (
                <p className="mt-3 border-l-2 border-accent pl-3 font-body text-sm leading-6 text-muted">
                  <span className="font-bold text-primary">Your reply: </span>
                  {review.reply}
                </p>
              ) : review.pending ? null : replyingTo === review.id ? (
                <div className="mt-4 grid gap-2">
                  <label htmlFor={`reply-${review.id}`} className="sr-only">
                    Reply to this review
                  </label>
                  <textarea
                    id={`reply-${review.id}`}
                    rows={3}
                    maxLength={1000}
                    value={replyText}
                    onChange={(event) => setReplyText(event.target.value)}
                    placeholder="Thank them, or set the record straight. You can reply once."
                    className="w-full resize-none rounded-lg border border-border bg-bg px-3 py-2 font-body text-sm text-primary outline-none placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/40"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleReply(review)}
                      disabled={isReplying || !replyText.trim()}
                      className="inline-flex items-center gap-2 rounded bg-primary px-4 py-2 font-accent text-[11px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-accent hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60"
                      aria-busy={isReplying}
                    >
                      <AsyncButtonContent
                        isPending={isReplying}
                        pendingLabel="Posting reply…"
                      >
                        Post reply
                      </AsyncButtonContent>
                    </button>
                    <button
                      type="button"
                      onClick={() => setReplyingTo(null)}
                      className="rounded px-3 py-2 font-body text-xs font-bold text-muted hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : review.direction === "TENANT_TO_HOST" ? (
                <button
                  type="button"
                  onClick={() => {
                    setReplyingTo(review.id);
                    setReplyText("");
                  }}
                  className="mt-4 font-body text-sm font-bold text-accent-alt underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Reply publicly
                </button>
              ) : null}
            </article>
          ))
        )}
      </section>
    </main>
  );
}
