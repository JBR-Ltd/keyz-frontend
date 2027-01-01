"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  Clock3,
  FileCheck2,
  Landmark,
  MapPin,
  Plus,
  ShieldCheck,
  WalletCards,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { propertyPath } from "@/lib/publicIds";
import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactElement,
} from "react";
import PropertyPrice from "@/components/property/PropertyPrice";
import ResilientPropertyImage from "@/components/property/ResilientPropertyImage";
import { IconTile } from "@/components/ui/icon-tile";
import { StatusBadge } from "@/components/ui/status-badge";
import { utilityCardVariants } from "@/components/ui/utility-card";
import {
  getHostBookings,
  type Booking,
  type BookingStatus,
} from "@/lib/bookings";
import { getMyEscrow, type EscrowEntry, type EscrowStatus } from "@/lib/escrow";
import {
  getHostDashboardSummary,
  type HostDashboardSummary,
} from "@/lib/dashboard";
import {
  DRAFT_ID_PREFIX,
  getPropertyPortfolio,
  type BackendProperty,
  type PropertyPortfolio,
} from "@/lib/hostListings";
import { getDrafts, type PropertyDraft } from "@/lib/propertyDrafts";
import { useAuthenticatedUser } from "@/lib/account";
import { useHostVerification } from "@/lib/hostVerification";
import { EmptyState } from "@/components/ui/empty-state";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";

// === Types

type DashboardViewState = "auto" | "empty" | "error" | "loading" | "populated";
type DashboardMode = "error" | "loading" | "onboarding" | "operational";
type AttentionTone = "neutral" | "urgent" | "warning";
type PropertyStatus = "Archived" | "Live" | "Needs attention" | "Occupied";
type PropertyVerification = "Pending" | "Verified";
type TenancyStatus = "Available" | "Move-in scheduled" | "Occupied";
type OnboardingMilestoneStatus = "complete" | "current" | "upcoming";

interface AttentionItem {
  actionLabel: string;
  description: string;
  href: string;
  icon: LucideIcon;
  id: string;
  title: string;
  tone: AttentionTone;
}

interface DashboardProperty {
  actionHref: string;
  address: string;
  id: number;
  imageUrl: string | null;
  monthlyRent: number;
  nextAction: string;
  status: PropertyStatus;
  tenancyStatus: TenancyStatus;
  title: string;
  verification: PropertyVerification;
}

interface SummaryItem {
  detail: string;
  icon: LucideIcon;
  label: string;
  source: "bookings" | "escrow" | "portfolio";
  tone: "accent" | "neutral" | "primary";
  value: number | string;
}

interface FirstTimeDashboardProps {
  drafts: PropertyDraft[];
  error: string;
  firstName?: string;
  identityVerified: boolean;
  onRetry: () => void;
  properties: BackendProperty[];
  summary: HostDashboardSummary | null;
}

interface OnboardingMilestone {
  desktopLabel: string;
  mobileLabel: string;
  status: OnboardingMilestoneStatus;
}

interface DashboardSkeletonProps {
  animate: boolean;
}

// === Constants

const ATTENTION_STYLES: Record<AttentionTone, string> = {
  urgent: "bg-red-700/10 text-red-700",
  warning: "bg-accent/10 text-accent-alt",
  neutral: "bg-primary/5 text-primary",
};

const PROPERTY_STATUS_TONES: Record<
  PropertyStatus,
  "danger" | "neutral" | "primary"
> = {
  Archived: "neutral",
  Live: "primary",
  Occupied: "neutral",
  "Needs attention": "danger",
};

const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  CANCELLED: "Cancelled",
  COMPLETED: "Completed",
};

const BOOKING_STATUS_TONES: Record<
  BookingStatus,
  "accent" | "danger" | "neutral" | "primary"
> = {
  PENDING: "accent",
  CONFIRMED: "primary",
  CANCELLED: "danger",
  COMPLETED: "neutral",
};

const ESCROW_STATUS_LABELS: Record<EscrowStatus, string> = {
  AWAITING_PAYMENT: "Awaiting payment",
  HELD: "Held",
  RELEASING: "Releasing",
  REFUNDING: "Refund on its way",
  DISPUTED: "Disputed",
  RELEASED: "Paid out",
  REFUNDED: "Refunded",
  FAILED: "Failed",
};

const ESCROW_STATUS_TONES: Record<
  EscrowStatus,
  "accent" | "danger" | "neutral" | "primary"
> = {
  AWAITING_PAYMENT: "accent",
  HELD: "primary",
  RELEASING: "primary",
  REFUNDING: "primary",
  DISPUTED: "danger",
  RELEASED: "neutral",
  REFUNDED: "neutral",
  FAILED: "danger",
};

// === Helpers

function isDashboardViewState(
  value: string | null,
): value is DashboardViewState {
  return ["empty", "error", "loading", "populated"].includes(value ?? "");
}

function subscribeToDashboardState(): () => void {
  return () => undefined;
}

function getDashboardViewState(): DashboardViewState {
  const requestedState = new URLSearchParams(window.location.search).get(
    "state",
  );

  return isDashboardViewState(requestedState) ? requestedState : "auto";
}

function getServerDashboardViewState(): DashboardViewState {
  return "auto";
}

function formatStayDates(booking: Booking): string {
  const formatDate = (value: string): string =>
    new Date(value).toLocaleDateString("en-NG", {
      day: "numeric",
      month: "short",
    });

  if (!booking.startDate || !booking.endDate) {
    if (booking.tenancyStartDate) {
      return `Move in ${formatDate(booking.tenancyStartDate)}`;
    }

    return booking.preferredMoveInDate
      ? `Move in ${formatDate(booking.preferredMoveInDate)}`
      : "Flexible move-in";
  }

  return `${formatDate(booking.startDate)} to ${formatDate(booking.endDate)}`;
}

function getTenancyStatus(
  propertyId: number,
  bookings: Booking[],
  now: number,
): TenancyStatus {
  const confirmed = bookings.filter(
    (booking) =>
      booking.propertyId === propertyId && booking.status === "CONFIRMED",
  );
  const hasActiveStay = confirmed.some((booking) => {
    // The server knows whether an accepted rental has reached its move-in yet
    if (booking.lifecycleStage) {
      return booking.lifecycleStage === "ACTIVE";
    }

    if (booking.bookingKind === "RENTAL_REQUEST" || !booking.endDate) {
      return true;
    }

    return (
      booking.startDate !== null &&
      new Date(booking.startDate).getTime() <= now &&
      new Date(booking.endDate).getTime() >= now
    );
  });

  if (hasActiveStay) {
    return "Occupied";
  }

  return confirmed.some(
    (booking) =>
      booking.lifecycleStage === "UPCOMING" ||
      (booking.startDate !== null &&
        new Date(booking.startDate).getTime() > now),
  )
    ? "Move-in scheduled"
    : "Available";
}

function mapDashboardProperty(
  property: BackendProperty,
  bookings: Booking[],
  now: number,
): DashboardProperty {
  const tenancyStatus = getTenancyStatus(property.id, bookings, now);
  // Archived wins over everything else, the same order getReviewStatus uses. An
  // archived listing stays verified and keeps its photo, so judging it on those
  // alone read as Live and sent the host to a public page the backend no longer
  // serves, which is a 404.
  const archived = property.archived === true;
  const needsAttention =
    !archived && (!property.verified || !property.imageUrl);
  // The public page serves live listings only, so sending an unverified one there
  // is a 404. Anything still needing work goes to the host's own page instead.
  const actionHref =
    archived || needsAttention
      ? `/landlord/listings/${property.id}`
      : tenancyStatus === "Available"
        ? propertyPath(property)
        : "/landlord/bookings";

  return {
    actionHref,
    address: property.address,
    id: property.id,
    imageUrl: property.imageUrl ?? null,
    monthlyRent: property.price,
    nextAction: archived
      ? "Restore listing"
      : needsAttention
        ? "Review property"
        : tenancyStatus === "Available"
          ? "View property"
          : "Manage tenancy",
    status: archived
      ? "Archived"
      : needsAttention
        ? "Needs attention"
        : tenancyStatus === "Occupied"
          ? "Occupied"
          : "Live",
    tenancyStatus,
    title: property.title,
    verification: property.verified ? "Verified" : "Pending",
  };
}

function getAttentionItems(
  identityVerified: boolean,
  payoutMissing: boolean,
  properties: BackendProperty[],
  bookings: Booking[],
  escrow: EscrowEntry[],
  summary: HostDashboardSummary | null,
): AttentionItem[] {
  const items: AttentionItem[] = [];
  const pendingBookings =
    summary?.bookings.requests ??
    bookings.filter((booking) => booking.status === "PENDING").length;
  const awaitingPayment = summary?.bookings.awaitingPayment ?? 0;
  const incompleteProperties = properties.filter(
    (property) => !property.verified || !property.imageUrl,
  );
  const disputedPayments =
    summary?.openDisputes ??
    escrow.filter((entry) => entry.status === "DISPUTED").length;

  if (!identityVerified) {
    items.push({
      id: "identity-verification",
      title: "Complete identity verification",
      description: "Verify your identity before publishing another home.",
      actionLabel: "Continue verification",
      href: "/landlord/verify",
      icon: ShieldCheck,
      tone: "urgent",
    });
  }

  // Rent is paid out to this account, so it is asked for up front rather than
  // discovered missing when the first payment is waiting to be released
  if (payoutMissing) {
    items.push({
      id: "payout-account",
      title: "Add your payout account",
      description:
        "Rent from your tenants is paid into this account. Add it now so nothing is held up later.",
      actionLabel: "Add payout account",
      href: "/landlord/verify/payout",
      icon: Landmark,
      tone: "urgent",
    });
  }

  if (pendingBookings > 0) {
    items.push({
      id: "booking-requests",
      title: `Respond to ${pendingBookings} tenancy request${pendingBookings === 1 ? "" : "s"}`,
      description: "Review each tenant request and respond when you are ready.",
      actionLabel: "Review requests",
      href: "/landlord/bookings",
      icon: FileCheck2,
      tone: "warning",
    });
  }

  if (awaitingPayment > 0) {
    items.push({
      id: "awaiting-payment",
      title: `${awaitingPayment} accepted booking${awaitingPayment === 1 ? " is" : "s are"} waiting on payment`,
      description:
        "Tenants have been asked to pay. Anything unpaid by its deadline is released automatically.",
      actionLabel: "View bookings",
      href: "/landlord/bookings",
      icon: Landmark,
      tone: "neutral",
    });
  }

  if (incompleteProperties.length > 0) {
    const firstProperty = incompleteProperties[0];

    items.push({
      id: "property-review",
      title: `${incompleteProperties.length} propert${incompleteProperties.length === 1 ? "y needs" : "ies need"} attention`,
      description: "Complete missing media or property verification details.",
      actionLabel: "Review property",
      // Unverified listings are not public yet, so their public page is a 404
      href: `/landlord/listings/${firstProperty.id}`,
      icon: Building2,
      tone: "neutral",
    });
  }

  if (disputedPayments > 0) {
    items.push({
      id: "payment-disputes",
      title: `${disputedPayments} payment dispute${disputedPayments === 1 ? "" : "s"} open`,
      description: "Review the booking information and respond to the dispute.",
      actionLabel: "Review disputes",
      href: "/landlord/disputes",
      icon: AlertCircle,
      tone: "urgent",
    });
  }

  return items;
}

/** Paged detail lists cannot provide complete account totals. */
function getSummaryItems(summary: HostDashboardSummary | null): SummaryItem[] {
  const pendingRequests = summary?.bookings.requests ?? 0;
  const upcomingStays = summary?.bookings.upcoming ?? 0;
  const fundsHeld = summary?.money.held ?? 0;

  return [
    {
      label: "Live homes",
      source: "portfolio",
      value: String(summary?.listings.live ?? 0),
      detail: "Published and visible",
      icon: Building2,
      tone: "primary",
    },
    {
      label: "Tenancy requests",
      source: "bookings",
      value: String(pendingRequests),
      detail: pendingRequests ? "Waiting for a response" : "Nothing waiting",
      icon: FileCheck2,
      tone: "accent",
    },
    {
      label: "Upcoming move-ins",
      source: "bookings",
      value: String(upcomingStays),
      detail: upcomingStays ? "Confirmed handovers" : "None scheduled",
      icon: CalendarCheck2,
      tone: "neutral",
    },
    {
      label: "Funds held",
      source: "escrow",
      value: fundsHeld,
      detail: "Protected in escrow",
      icon: Landmark,
      tone: "primary",
    },
  ];
}

function getUpcomingBookings(bookings: Booking[], now: number): Booking[] {
  return bookings
    .filter(
      (booking) =>
        (booking.status === "PENDING" || booking.status === "CONFIRMED") &&
        (!booking.endDate || new Date(booking.endDate).getTime() >= now),
    )
    .sort(
      (left, right) =>
        new Date(
          left.tenancyStartDate ??
            left.startDate ??
            left.preferredMoveInDate ??
            0,
        ).getTime() -
        new Date(
          right.tenancyStartDate ??
            right.startDate ??
            right.preferredMoveInDate ??
            0,
        ).getTime(),
    )
    .slice(0, 3);
}

// === Components

function DashboardClassificationSkeleton({
  animate,
}: DashboardSkeletonProps): ReactElement {
  const pulseClass = animate ? "animate-pulse motion-reduce:animate-none" : "";

  return (
    <main
      className="min-h-screen overflow-x-hidden px-5 py-12 sm:px-8 lg:px-10 lg:py-16 xl:px-14"
      aria-busy="true"
    >
      <div className={pulseClass}>
        <header className="flex flex-col gap-5 pb-9 sm:flex-row sm:items-end sm:justify-between">
          <div className="h-12 w-72 max-w-full rounded-lg bg-skeleton-strong" />
          <div className="h-12 w-40 rounded-full bg-skeleton" />
        </header>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="h-36 rounded-lg border border-border bg-bg p-5 shadow-sm"
            >
              <div className="h-3 w-24 rounded-full bg-skeleton" />
              <div className="mt-6 h-8 w-16 rounded-lg bg-skeleton-strong" />
              <div className="mt-5 h-3 w-28 rounded-full bg-skeleton" />
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(19rem,0.6fr)]">
          <div className="h-52 rounded-lg bg-skeleton-strong" />
          <div className="h-52 rounded-lg bg-skeleton" />
        </div>
      </div>
      <span className="sr-only">Loading your landlord dashboard</span>
    </main>
  );
}

function OnboardingDashboardSkeleton({
  animate,
}: DashboardSkeletonProps): ReactElement {
  return (
    <main
      className="min-h-screen px-5 py-14 sm:px-8 lg:px-10 lg:py-20 xl:px-14"
      aria-busy="true"
    >
      <div
        className={`mx-auto w-full max-w-4xl text-center ${
          animate ? "animate-pulse motion-reduce:animate-none" : ""
        }`}
      >
        <div className="mx-auto h-3 w-36 rounded-full bg-skeleton" />

        <div className="relative mt-12 grid grid-cols-3">
          <div className="absolute left-[16.667%] right-[16.667%] top-5 h-px bg-skeleton" />
          {Array.from({ length: 3 }, (_, index) => (
            <div
              key={index}
              className="relative z-10 flex flex-col items-center"
            >
              <div className="h-10 w-10 rounded-full bg-skeleton-strong" />
              <div className="mt-3 h-3 w-20 max-w-[80%] rounded-full bg-skeleton" />
            </div>
          ))}
        </div>

        <div className="mx-auto mt-14 h-3 w-20 rounded-full bg-skeleton" />
        <div className="mx-auto mt-5 h-10 w-[32rem] max-w-full rounded-lg bg-skeleton-strong" />
        <div className="mx-auto mt-4 h-4 w-[26rem] max-w-full rounded-full bg-skeleton" />
        <div className="mx-auto mt-8 h-12 w-48 rounded-full bg-skeleton-strong" />
      </div>
      <span className="sr-only">Loading your landlord dashboard</span>
    </main>
  );
}

function FirstTimeDashboard({
  drafts,
  error,
  firstName,
  identityVerified,
  onRetry,
  properties,
  summary,
}: FirstTimeDashboardProps): ReactElement {
  if (error) {
    return (
      <main className="grid min-h-[70vh] place-items-center px-5 py-14 text-center sm:px-8">
        <section className="w-full max-w-xl">
          <IconTile size="lg" shape="circle" tone="accent" className="mx-auto">
            <AlertCircle size={28} aria-hidden="true" />
          </IconTile>
          <h1 className="mt-6 font-display text-3xl font-bold text-primary">
            Your dashboard could not be loaded
          </h1>
          <p className="mx-auto mt-3 max-w-md font-body text-sm leading-6 text-muted">
            {error}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-7 inline-flex min-h-12 items-center justify-center rounded-full bg-primary px-6 font-body text-sm font-bold text-white transition-colors hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Try again
          </button>
        </section>
      </main>
    );
  }

  const latestDraft = drafts.reduce<PropertyDraft | null>((latest, draft) => {
    if (!latest) return draft;
    return new Date(draft.updatedAt).getTime() >
      new Date(latest.updatedAt).getTime()
      ? draft
      : latest;
  }, null);
  const hasPublishedListing =
    (summary?.listings.total ?? properties.length) > 0;
  const hasLiveListing =
    (summary?.listings.live ??
      properties.filter((property) => property.verified).length) > 0;
  const propertyAwaitingVerification = properties.find(
    (property) => !property.verified,
  );
  const draftHref = latestDraft
    ? `/landlord/listings/create?draft=${DRAFT_ID_PREFIX}${latestDraft.id}`
    : "/landlord/listings/create";
  const propertyVerificationHref = propertyAwaitingVerification
    ? `/landlord/listings/${propertyAwaitingVerification.id}/verify`
    : "/landlord/saved-listings";
  const currentStep = identityVerified ? 3 : 2;
  const primaryAction = !identityVerified
    ? {
        description:
          "A quick identity check helps tenants know they are dealing with a trusted host.",
        href: "/landlord/verify",
        label: "Verify your identity",
        title: "Let’s confirm it’s you",
      }
    : !hasPublishedListing
      ? {
          description: latestDraft
            ? `Your listing is ${latestDraft.completionPercent}% complete and ready for you to continue.`
            : "Share the details tenants need to understand and trust your home.",
          href: draftHref,
          label: latestDraft ? "Continue your listing" : "Create your listing",
          title: latestDraft
            ? "Finish your first listing"
            : "Add your first home",
        }
      : {
          description:
            "Confirm your right to list this property so it can become visible to tenants.",
          href: propertyVerificationHref,
          label: "Verify your property",
          title: "One last check before your home goes live",
        };
  const secondaryActionLabel = latestDraft
    ? `Continue your listing, ${latestDraft.completionPercent}% complete`
    : "Start a private listing";
  const milestones: OnboardingMilestone[] = [
    {
      desktopLabel: "Account created",
      mobileLabel: "Account",
      status: "complete",
    },
    {
      desktopLabel: "Identity check",
      mobileLabel: "Identity",
      status: identityVerified ? "complete" : "current",
    },
    {
      desktopLabel: "Publish your home",
      mobileLabel: "Publish",
      status: hasLiveListing
        ? "complete"
        : identityVerified
          ? "current"
          : "upcoming",
    },
  ];

  return (
    <main className="min-h-screen px-5 py-14 sm:px-8 lg:px-10 lg:py-20 xl:px-14">
      <div className="mx-auto w-full max-w-4xl text-center">
        <header>
          <p className="font-accent text-xs font-bold uppercase tracking-[0.24em] text-accent-alt">
            Welcome to Rello{firstName ? `, ${firstName}` : ""}
          </p>
        </header>

        <nav className="mt-11" aria-label="Landlord setup progress">
          <ol className="relative grid grid-cols-3">
            {milestones.map((milestone, index) => {
              const isComplete = milestone.status === "complete";
              const isCurrent = milestone.status === "current";
              const nextMilestone = milestones[index + 1];
              const connectorComplete =
                nextMilestone?.status === "complete" ||
                nextMilestone?.status === "current";

              return (
                <li
                  key={milestone.desktopLabel}
                  className="relative flex min-w-0 flex-col items-center"
                  aria-current={isCurrent ? "step" : undefined}
                >
                  {nextMilestone ? (
                    <span
                      className={`absolute left-1/2 top-5 h-px w-full ${
                        connectorComplete ? "bg-accent" : "bg-border"
                      }`}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span
                    className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full border font-body text-sm font-bold ${
                      isComplete
                        ? "border-primary bg-primary text-white"
                        : isCurrent
                          ? "border-accent bg-accent text-primary shadow-[0_0_0_5px_rgba(211,154,52,0.12)]"
                          : "border-border bg-bg text-muted"
                    }`}
                    aria-hidden="true"
                  >
                    {isComplete ? <CheckCircle2 size={19} /> : index + 1}
                  </span>
                  <span className="mt-3 font-body text-xs font-semibold text-primary sm:text-sm">
                    <span className="sm:hidden">{milestone.mobileLabel}</span>
                    <span className="hidden sm:inline">
                      {milestone.desktopLabel}
                    </span>
                  </span>
                  <span className="sr-only">
                    {isComplete
                      ? "Completed"
                      : isCurrent
                        ? "Current step"
                        : "Upcoming"}
                  </span>
                </li>
              );
            })}
          </ol>
        </nav>

        <section className="mx-auto mt-14 max-w-3xl" aria-live="polite">
          <p className="font-body text-xs font-bold uppercase tracking-[0.18em] text-accent-alt">
            Step {currentStep} of 3
          </p>
          <h1 className="mt-4 font-display text-3xl font-bold leading-tight text-primary sm:text-4xl lg:text-5xl">
            {primaryAction.title}
          </h1>
          <p className="mx-auto mt-4 max-w-xl font-body text-base leading-7 text-muted">
            {primaryAction.description}
          </p>
          <Link
            href={primaryAction.href}
            className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-7 font-body text-sm font-bold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-accent motion-reduce:transform-none motion-reduce:transition-none"
          >
            {primaryAction.label}
            <ArrowRight size={17} aria-hidden="true" />
          </Link>

          {!identityVerified ? (
            <div className="mt-6 flex flex-col items-center justify-center gap-2 font-body text-sm sm:flex-row sm:gap-3">
              <span className="text-muted">
                Your draft stays private until you publish.
              </span>
              <span className="hidden text-border sm:inline" aria-hidden="true">
                •
              </span>
              <Link
                href={draftHref}
                className="inline-flex min-h-11 items-center gap-1.5 font-bold text-primary underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {secondaryActionLabel}
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}

export default function LandlordDashboardPage(): ReactElement {
  const reduceMotion = useReducedMotion();
  const requestedViewState = useSyncExternalStore(
    subscribeToDashboardState,
    getDashboardViewState,
    getServerDashboardViewState,
  );
  const {
    error: accountError,
    isLoading: isAccountLoading,
    user,
  } = useAuthenticatedUser();
  const { isLoading: isVerificationLoading, snapshot: verification } =
    useHostVerification();
  // Skeletons appear only if loading outlasts a moment, so a fast response does
  // not flash placeholder blocks at the user
  const [showSkeletons, setShowSkeletons] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowSkeletons(true), 150);

    return () => window.clearTimeout(timer);
  }, []);

  const [portfolio, setPortfolio] = useState<PropertyPortfolio | null>(null);
  const [drafts, setDrafts] = useState<PropertyDraft[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [escrow, setEscrow] = useState<EscrowEntry[]>([]);
  const [isPortfolioLoading, setIsPortfolioLoading] = useState(true);
  const [isDraftsLoading, setIsDraftsLoading] = useState(true);
  const [isBookingsLoading, setIsBookingsLoading] = useState(true);
  const [isEscrowLoading, setIsEscrowLoading] = useState(true);
  const [portfolioError, setPortfolioError] = useState("");
  const [draftsError, setDraftsError] = useState("");
  const [bookingsError, setBookingsError] = useState("");
  const [escrowError, setEscrowError] = useState("");
  // Captured when the data lands rather than read during render: Date.now() in a
  // render body is impure and makes every memo below unstable
  const [loadedAt] = useState(() => Date.now());
  const [summary, setSummary] = useState<HostDashboardSummary | null>(null);
  const [isSummaryLoading, setIsSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState("");
  const [summaryReloadKey, setSummaryReloadKey] = useState(0);
  const [loadedSummaryKey, setLoadedSummaryKey] = useState(-1);

  const shouldLoadOnboardingData =
    requestedViewState === "empty" || summary?.listings.total === 0;
  const shouldLoadOperationalData =
    requestedViewState === "populated" || (summary?.listings.total ?? 0) > 0;

  useEffect(() => {
    let active = true;

    void getPropertyPortfolio().then((result) => {
      if (!active) return;

      setPortfolio(result.data);
      setPortfolioError(result.data ? "" : (result.message ?? ""));
      setIsPortfolioLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    void getHostDashboardSummary().then((result) => {
      if (!active) return;

      setSummary(result.data);
      setSummaryError(
        result.message ??
          (result.data ? "" : "Your figures could not be loaded."),
      );
      setIsSummaryLoading(false);
      setLoadedSummaryKey(summaryReloadKey);
    });

    return () => {
      active = false;
    };
  }, [summaryReloadKey]);

  useEffect(() => {
    if (!shouldLoadOnboardingData) return;

    let active = true;

    void getDrafts().then((result) => {
      if (!active) return;

      setDrafts(result.data);
      setDraftsError(result.message ?? "");
      setIsDraftsLoading(false);
    });

    return () => {
      active = false;
    };
  }, [shouldLoadOnboardingData]);

  useEffect(() => {
    if (!shouldLoadOperationalData) return;

    let active = true;

    void getHostBookings().then((result) => {
      if (!active) return;

      setBookings(result.data);
      setBookingsError(result.message ?? "");
      setIsBookingsLoading(false);
    });

    return () => {
      active = false;
    };
  }, [shouldLoadOperationalData]);

  useEffect(() => {
    if (!shouldLoadOperationalData) return;

    let active = true;

    void getMyEscrow().then((result) => {
      if (!active) return;

      setEscrow(result.data);
      setEscrowError(result.message ?? "");
      setIsEscrowLoading(false);
    });

    return () => {
      active = false;
    };
  }, [shouldLoadOperationalData]);

  // New requests, payments and listing reviews show up without a reload. A failed
  // check keeps what is on screen
  useLiveRefresh(
    async () => {
      const [portfolioResult, summaryResult, bookingsResult, escrowResult] =
        await Promise.all([
          getPropertyPortfolio(),
          getHostDashboardSummary(),
          shouldLoadOperationalData ? getHostBookings() : null,
          shouldLoadOperationalData ? getMyEscrow() : null,
        ]);

      if (portfolioResult.data) setPortfolio(portfolioResult.data);
      if (summaryResult.data && !summaryResult.message) {
        setSummary(summaryResult.data);
      }
      if (bookingsResult && !bookingsResult.message) {
        setBookings(bookingsResult.data);
      }
      if (escrowResult && !escrowResult.message) setEscrow(escrowResult.data);
    },
    { enabled: !isPortfolioLoading && !isSummaryLoading },
  );

  const verified = verification?.identity.status === "approved";
  const payoutMissing =
    verification !== null && verification.payout.status !== "approved";
  const portfolioProperties = useMemo(
    () => portfolio?.properties ?? [],
    [portfolio],
  );
  const now = loadedAt;
  const summaryItems = useMemo(() => getSummaryItems(summary), [summary]);
  const attentionItems = useMemo(
    () =>
      getAttentionItems(
        verified,
        payoutMissing,
        portfolioProperties,
        bookings,
        escrow,
        summary,
      ),
    [verified, payoutMissing, portfolioProperties, bookings, escrow, summary],
  );
  const dashboardProperties = useMemo(
    () =>
      portfolioProperties
        .slice(0, 4)
        .map((property) => mapDashboardProperty(property, bookings, now)),
    [portfolioProperties, bookings, now],
  );
  const upcomingBookings = useMemo(
    () => getUpcomingBookings(bookings, now),
    [bookings, now],
  );
  const recentEscrow = useMemo(() => escrow.slice(0, 3), [escrow]);
  const fundsHeld = summary?.money.held ?? 0;
  const forceLoading = requestedViewState === "loading";
  const forceError = requestedViewState === "error";
  const accountBusy = forceLoading || isAccountLoading;
  const portfolioBusy = forceLoading || isPortfolioLoading;
  const bookingsBusy = forceLoading || isBookingsLoading;
  const escrowBusy = forceLoading || isEscrowLoading;
  const attentionBusy =
    forceLoading ||
    isVerificationLoading ||
    isPortfolioLoading ||
    isBookingsLoading ||
    isEscrowLoading;
  const resolvedPortfolioError = forceError
    ? "Properties could not be loaded."
    : portfolioError;
  const resolvedBookingsError = forceError
    ? "Tenancies could not be loaded."
    : bookingsError;
  const resolvedEscrowError = forceError
    ? "Payments could not be loaded."
    : escrowError;
  const attentionError = forceError
    ? "Action items could not be loaded."
    : ([portfolioError, bookingsError, escrowError].find(Boolean) ?? "");
  const forceOnboarding = requestedViewState === "empty";
  const forceOperational = requestedViewState === "populated";
  const initialSummaryPending =
    summary === null &&
    !summaryError &&
    (isSummaryLoading || loadedSummaryKey !== summaryReloadKey);
  const dashboardMode: DashboardMode = forceLoading
    ? "loading"
    : forceError
      ? "error"
      : forceOnboarding
        ? "onboarding"
        : forceOperational
          ? "operational"
          : initialSummaryPending
            ? "loading"
            : summaryError || summary === null
              ? "error"
              : summary.listings.total === 0
                ? "onboarding"
                : "operational";
  const onboardingBusy =
    dashboardMode === "onboarding" &&
    !forceOnboarding &&
    (isAccountLoading ||
      isVerificationLoading ||
      isDraftsLoading ||
      isPortfolioLoading);
  const onboardingError = forceError
    ? "Your landlord setup could not be loaded."
    : ([
        accountError,
        !isVerificationLoading && verification === null
          ? "Your verification status could not be loaded."
          : "",
        summaryError,
        portfolioError,
        draftsError,
      ].find(Boolean) ?? "");

  if (dashboardMode === "loading") {
    return <DashboardClassificationSkeleton animate={showSkeletons} />;
  }

  if (onboardingBusy) {
    return <OnboardingDashboardSkeleton animate={showSkeletons} />;
  }

  if (dashboardMode === "error") {
    return (
      <FirstTimeDashboard
        drafts={[]}
        error={
          forceError
            ? "Your landlord dashboard could not be loaded."
            : summaryError || "Your landlord dashboard could not be loaded."
        }
        firstName={user?.firstName}
        identityVerified={verified}
        onRetry={() => window.location.reload()}
        properties={[]}
        summary={null}
      />
    );
  }

  if (dashboardMode === "onboarding") {
    return (
      <FirstTimeDashboard
        drafts={forceOnboarding ? [] : drafts}
        error={forceOnboarding ? "" : onboardingError}
        firstName={user?.firstName}
        identityVerified={forceOnboarding ? false : verified}
        onRetry={() => window.location.reload()}
        properties={forceOnboarding ? [] : portfolioProperties}
        summary={forceOnboarding ? null : summary}
      />
    );
  }
  return (
    <motion.main
      className="min-h-screen overflow-x-hidden px-5 py-12 sm:px-8 lg:px-10 lg:py-16 xl:px-14"
      initial={reduceMotion ? false : { opacity: 0, y: 16 }}
      animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
    >
      <header className="flex flex-col gap-6 pb-9 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-h-12" aria-busy={accountBusy}>
          {accountBusy ? (
            <div
              className={`h-16 w-72 max-w-full rounded-lg bg-skeleton sm:h-12 ${showSkeletons ? "animate-pulse motion-reduce:animate-none" : ""}`}
            />
          ) : (
            <h1 className="font-display text-3xl font-bold leading-tight text-primary sm:text-4xl">
              Welcome back{user?.firstName ? `, ${user.firstName}` : ""}.
            </h1>
          )}
        </div>
        <Link
          href="/landlord/listings/create"
          className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 self-start rounded-full bg-primary px-6 font-body text-sm font-bold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:self-auto"
        >
          <Plus size={18} />
          Add a listing
        </Link>
      </header>

      <section
        className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
        aria-label="Portfolio summary"
      >
        {summaryItems.map(
          ({ detail, icon: Icon, label, tone, value }, index) => {
            const sourceLoading =
              forceLoading ||
              isSummaryLoading ||
              loadedSummaryKey !== summaryReloadKey;
            const sourceError = forceError
              ? "Your figures could not be loaded."
              : summaryError;

            if (sourceLoading) {
              return (
                <article
                  key={label}
                  className="min-h-40 rounded-lg border border-border bg-bg p-4 shadow-sm sm:p-5"
                  aria-busy="true"
                >
                  <div
                    className={
                      showSkeletons
                        ? "animate-pulse motion-reduce:animate-none"
                        : ""
                    }
                  >
                    <div className="flex items-start justify-between gap-2 sm:gap-4">
                      <div className="h-3 w-20 max-w-[60%] rounded-full bg-skeleton sm:w-24" />
                      <div className="h-9 w-9 shrink-0 rounded-lg bg-skeleton sm:h-11 sm:w-11" />
                    </div>
                    <div
                      className={`mt-5 h-8 max-w-full rounded-lg bg-skeleton ${index === 3 ? "w-32 sm:w-40" : "w-14 sm:w-16"}`}
                    />
                    <div className="mt-5 h-3 w-24 max-w-full rounded-full bg-skeleton sm:w-28" />
                  </div>
                </article>
              );
            }

            return (
              <article
                key={label}
                className={`${utilityCardVariants({
                  tone:
                    tone === "accent"
                      ? "accentTint"
                      : tone === "primary"
                        ? "primaryTint"
                        : "soft",
                  padding: "compact",
                  interactive: !sourceError,
                })} min-h-40 sm:p-5`}
              >
                <div className="flex items-start justify-between gap-2 sm:gap-4">
                  <p className="min-w-0 font-body text-[0.6875rem] font-medium uppercase tracking-[0.12em] text-muted sm:text-xs sm:tracking-[0.14em]">
                    {label}
                  </p>
                  <IconTile
                    tone={tone}
                    className="h-9 w-9 shrink-0 sm:h-11 sm:w-11"
                  >
                    <Icon size={19} />
                  </IconTile>
                </div>
                <p className="mt-4 break-words font-display text-xl font-bold leading-none text-primary min-[430px]:text-2xl sm:text-3xl">
                  {sourceError ? (
                    "Unavailable"
                  ) : typeof value === "number" ? (
                    <PropertyPrice value={value} />
                  ) : (
                    value
                  )}
                </p>
                <p className="mt-5 font-body text-xs font-bold leading-5 text-primary/70">
                  {sourceError ? (
                    <button
                      type="button"
                      onClick={() =>
                        setSummaryReloadKey((current) => current + 1)
                      }
                      className="rounded font-bold underline focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      Try again
                    </button>
                  ) : (
                    detail
                  )}
                </p>
              </article>
            );
          },
        )}
      </section>

      {attentionBusy || attentionItems.length || attentionError ? (
        <section
          className="mt-8 overflow-hidden rounded-lg bg-bg shadow-sm"
          aria-busy={attentionBusy}
        >
          <div className="flex min-h-24 flex-wrap items-end justify-between gap-4 border-b border-primary/10 px-5 py-5 sm:px-6">
            <div>
              <p className="font-accent text-xs font-bold uppercase tracking-[0.22em] text-accent-alt">
                Action centre
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
                Needs attention
              </h2>
            </div>
            {attentionBusy ? (
              <span
                className={`h-8 w-24 rounded-full bg-skeleton ${showSkeletons ? "animate-pulse motion-reduce:animate-none" : ""}`}
                aria-hidden="true"
              />
            ) : attentionItems.length ? (
              <StatusBadge tone="accent">
                {attentionItems.length} open task
                {attentionItems.length === 1 ? "" : "s"}
              </StatusBadge>
            ) : null}
          </div>
          {attentionBusy ? (
            <div
              className={`divide-y divide-primary/10 ${showSkeletons ? "animate-pulse motion-reduce:animate-none" : ""}`}
            >
              {Array.from({ length: 3 }, (_, index) => (
                <div
                  key={index}
                  className="grid min-h-24 grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-4 px-5 py-4 sm:grid-cols-[2.75rem_minmax(0,42rem)_auto] sm:justify-start sm:px-6"
                >
                  <div className="h-11 w-11 shrink-0 rounded-full bg-skeleton" />
                  <div className="min-w-0">
                    <div className="h-4 w-48 max-w-[70%] rounded-full bg-skeleton" />
                    <div className="mt-3 h-3 w-72 max-w-[90%] rounded-full bg-skeleton" />
                  </div>
                  <div className="col-start-2 h-4 w-24 rounded-full bg-skeleton sm:col-start-auto" />
                </div>
              ))}
            </div>
          ) : attentionItems.length ? (
            <div className="divide-y divide-primary/10">
              {attentionItems.map(
                ({
                  actionLabel,
                  description,
                  href,
                  icon: Icon,
                  id,
                  title,
                  tone,
                }) => (
                  <article
                    key={id}
                    className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-4 px-5 py-5 transition-colors hover:bg-surface-soft sm:grid-cols-[2.75rem_minmax(0,42rem)_auto] sm:items-center sm:justify-start sm:px-6"
                  >
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${ATTENTION_STYLES[tone]}`}
                    >
                      <Icon size={20} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-body text-sm font-bold text-primary">
                        {title}
                      </h3>
                      <p className="mt-1 max-w-2xl font-body text-sm leading-6 text-muted">
                        {description}
                      </p>
                    </div>
                    <Link
                      href={href}
                      className="col-start-2 inline-flex min-h-10 shrink-0 items-center gap-2 justify-self-start font-body text-sm font-bold text-primary hover:text-accent-alt focus:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:col-start-auto"
                    >
                      {actionLabel}
                      <ArrowRight size={16} />
                    </Link>
                  </article>
                ),
              )}
              {attentionError ? (
                <p className="px-5 py-4 font-body text-xs text-muted sm:px-6">
                  Some action items could not be checked. Refresh to try again.
                </p>
              ) : null}
            </div>
          ) : (
            <div className="px-5 py-10 text-center sm:px-6">
              <AlertCircle size={24} className="mx-auto text-red-700" />
              <p className="mt-3 font-body text-sm font-bold text-primary">
                {attentionError}
              </p>
            </div>
          )}
        </section>
      ) : null}

      <section
        className="mt-8 overflow-hidden rounded-lg bg-bg shadow-sm"
        aria-busy={portfolioBusy}
      >
        <div className="border-b border-primary/10 px-5 py-5 sm:px-6">
          <p className="font-accent text-xs font-bold uppercase tracking-[0.22em] text-primary">
            Portfolio
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
            Your properties
          </h2>
        </div>
        {portfolioBusy ? (
          <div
            className={`divide-y divide-primary/10 ${showSkeletons ? "animate-pulse motion-reduce:animate-none" : ""}`}
            aria-hidden="true"
          >
            {Array.from({ length: 3 }, (_, index) => (
              <div
                key={index}
                className="grid min-h-32 gap-5 p-5 sm:grid-cols-[8rem_1fr] sm:items-center sm:px-6 lg:grid-cols-[9rem_minmax(12rem,1.2fr)_minmax(9rem,0.75fr)_minmax(9rem,0.75fr)_auto]"
              >
                <div className="h-28 rounded-lg bg-skeleton-strong sm:h-24" />
                <div>
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-36 rounded-full bg-skeleton" />
                    <div className="h-6 w-14 rounded-full bg-skeleton" />
                  </div>
                  <div className="mt-3 h-3 w-32 rounded-full bg-skeleton" />
                </div>
                <div>
                  <div className="h-3 w-20 rounded-full bg-skeleton" />
                  <div className="mt-3 h-6 w-28 rounded-full bg-skeleton" />
                </div>
                <div>
                  <div className="h-6 w-20 rounded-full bg-skeleton" />
                  <div className="mt-3 h-3 w-24 rounded-full bg-skeleton" />
                </div>
                <div className="h-4 w-24 rounded-full bg-skeleton" />
              </div>
            ))}
          </div>
        ) : resolvedPortfolioError ? (
          <div className="px-5 py-12 text-center sm:px-6">
            <AlertCircle size={28} className="mx-auto text-red-700" />
            <p className="mt-4 font-body text-sm font-bold text-primary">
              Properties could not be loaded
            </p>
            <p className="mt-2 font-body text-sm text-muted">
              {resolvedPortfolioError}
            </p>
          </div>
        ) : dashboardProperties.length ? (
          <div className="divide-y divide-primary/10">
            {dashboardProperties.map((property) => (
              <article
                key={property.id}
                className="grid gap-5 p-5 transition-colors hover:bg-surface-soft sm:grid-cols-[8rem_1fr] sm:items-center sm:px-6 lg:grid-cols-[9rem_minmax(12rem,1.2fr)_minmax(9rem,0.75fr)_minmax(9rem,0.75fr)_auto]"
              >
                <div className="relative h-28 overflow-hidden rounded-lg bg-surface-soft sm:h-24">
                  <ResilientPropertyImage
                    src={property.imageUrl}
                    alt={property.title}
                    fill
                    sizes="(max-width: 640px) 100vw, 144px"
                    className="object-cover"
                    compactPlaceholder
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-body text-base font-bold text-primary">
                      {property.title}
                    </h3>
                    <StatusBadge
                      size="sm"
                      tone={PROPERTY_STATUS_TONES[property.status]}
                    >
                      {property.status}
                    </StatusBadge>
                  </div>
                  <p className="mt-2 flex items-center gap-2 font-body text-sm text-muted">
                    <MapPin size={15} className="shrink-0" />
                    {property.address}
                  </p>
                </div>
                <div>
                  <p className="font-body text-xs font-medium uppercase tracking-[0.12em] text-muted">
                    Monthly rent
                  </p>
                  <p className="mt-2 font-display text-xl font-bold text-primary">
                    <PropertyPrice value={property.monthlyRent} />
                  </p>
                </div>
                <div className="flex flex-col items-start gap-2">
                  <StatusBadge
                    size="sm"
                    tone={
                      property.verification === "Verified"
                        ? "primary"
                        : "accent"
                    }
                    icon={
                      property.verification === "Verified" ? (
                        <CheckCircle2 size={13} />
                      ) : (
                        <Clock3 size={13} />
                      )
                    }
                  >
                    {property.verification}
                  </StatusBadge>
                  <span className="font-body text-xs font-bold text-muted">
                    {property.tenancyStatus}
                  </span>
                </div>
                <Link
                  href={property.actionHref}
                  className="inline-flex min-h-10 shrink-0 items-center gap-2 font-body text-sm font-bold text-primary hover:text-accent-alt focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {property.nextAction}
                  <ArrowRight size={16} />
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Building2}
            title="No properties yet"
            description="Add your first property. Once it is verified, tenants can find and book it."
            action={{
              label: "Add a listing",
              href: "/landlord/listings/create",
            }}
            variant="panel"
          />
        )}
      </section>

      <div className="mt-8 grid gap-8 xl:grid-cols-[1.1fr_0.9fr]">
        <section
          className="overflow-hidden rounded-lg bg-bg shadow-sm"
          aria-busy={bookingsBusy}
        >
          <div className="flex items-start justify-between gap-4 border-b border-primary/10 px-5 py-5 sm:items-end sm:px-6">
            <div className="min-w-0">
              <p className="font-accent text-xs font-bold uppercase tracking-[0.22em] text-primary">
                Tenancies
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold text-primary sm:text-3xl">
                Upcoming tenancies
              </h2>
            </div>
            <Link
              href="/landlord/bookings"
              className="shrink-0 whitespace-nowrap font-body text-sm font-bold text-primary hover:text-accent-alt focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              View all
            </Link>
          </div>
          {bookingsBusy ? (
            <div
              className={`divide-y divide-primary/10 ${showSkeletons ? "animate-pulse motion-reduce:animate-none" : ""}`}
              aria-hidden="true"
            >
              {Array.from({ length: 3 }, (_, index) => (
                <div
                  key={index}
                  className="flex h-24 items-center justify-between gap-4 px-5 sm:px-6"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <div className="h-4 w-36 rounded-full bg-skeleton" />
                      <div className="h-6 w-20 rounded-full bg-skeleton" />
                    </div>
                    <div className="mt-3 h-3 w-36 rounded-full bg-skeleton" />
                  </div>
                  <div className="h-6 w-24 rounded-full bg-skeleton" />
                </div>
              ))}
            </div>
          ) : resolvedBookingsError ? (
            <div className="px-5 py-12 text-center sm:px-6">
              <AlertCircle size={28} className="mx-auto text-red-700" />
              <p className="mt-4 font-body text-sm font-bold text-primary">
                Tenancies could not be loaded
              </p>
              <p className="mt-2 font-body text-sm text-muted">
                {resolvedBookingsError}
              </p>
            </div>
          ) : upcomingBookings.length ? (
            <div className="divide-y divide-primary/10">
              {upcomingBookings.map((booking) => (
                <article
                  key={booking.id}
                  className="grid gap-4 px-5 py-5 transition-colors hover:bg-surface-soft sm:grid-cols-[1fr_auto] sm:items-center sm:px-6"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-body text-sm font-bold text-primary">
                        {booking.propertyTitle}
                      </h3>
                      <StatusBadge
                        size="sm"
                        tone={BOOKING_STATUS_TONES[booking.status]}
                      >
                        {BOOKING_STATUS_LABELS[booking.status]}
                      </StatusBadge>
                    </div>
                    <p className="mt-2 font-body text-sm text-muted">
                      {booking.tenant?.name ?? "Tenant"} ·{" "}
                      {formatStayDates(booking)}
                    </p>
                  </div>
                  <p className="font-display text-xl font-bold text-primary">
                    <PropertyPrice value={booking.totalPrice} />
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={CalendarCheck2}
              title="No upcoming tenancies"
              description="Confirmed tenancies and new requests will appear here."
              variant="panel"
            />
          )}
        </section>

        <section
          className="overflow-hidden rounded-lg bg-primary text-white shadow-sm"
          aria-busy={
            escrowBusy ||
            isSummaryLoading ||
            loadedSummaryKey !== summaryReloadKey
          }
        >
          <div className="flex items-start justify-between gap-4 px-5 py-5 sm:px-6">
            <div>
              <p className="font-accent text-xs font-bold uppercase tracking-[0.22em] text-accent">
                Payments
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold">
                Escrow overview
              </h2>
              <p className="mt-3 font-body text-sm leading-6 text-white/70">
                Track money waiting, protected, and paid out.
              </p>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white/10 text-accent">
              <WalletCards size={21} />
            </span>
          </div>
          <div className="border-y border-white/10 px-5 py-5 sm:px-6">
            <p className="font-body text-xs font-medium uppercase tracking-[0.14em] text-white/60">
              Currently held
            </p>
            <p className="mt-2 font-display text-4xl font-bold">
              {forceLoading ||
              isSummaryLoading ||
              loadedSummaryKey !== summaryReloadKey ? (
                <span
                  className={`inline-block h-10 w-40 rounded-lg bg-white/20 align-middle ${showSkeletons ? "animate-pulse motion-reduce:animate-none" : ""}`}
                />
              ) : summaryError || forceError ? (
                "Unavailable"
              ) : (
                <PropertyPrice value={fundsHeld} />
              )}
            </p>
          </div>
          {escrowBusy ? (
            <div
              className={`divide-y divide-white/10 ${showSkeletons ? "animate-pulse motion-reduce:animate-none" : ""}`}
              aria-hidden="true"
            >
              {Array.from({ length: 3 }, (_, index) => (
                <div
                  key={index}
                  className="flex h-20 items-center justify-between gap-4 px-5 sm:px-6"
                >
                  <div className="flex-1">
                    <div className="h-4 w-40 rounded-full bg-white/20" />
                    <div className="mt-3 h-3 w-24 rounded-full bg-white/15" />
                  </div>
                  <div className="h-5 w-24 rounded-full bg-white/20" />
                </div>
              ))}
            </div>
          ) : resolvedEscrowError ? (
            <div className="px-5 py-12 text-center sm:px-6">
              <AlertCircle size={28} className="mx-auto text-accent" />
              <p className="mt-4 font-body text-sm font-bold">
                Payments could not be loaded
              </p>
              <p className="mt-2 font-body text-sm text-white/60">
                {resolvedEscrowError}
              </p>
            </div>
          ) : recentEscrow.length ? (
            <div className="divide-y divide-white/10">
              {recentEscrow.map((entry) => (
                <article
                  key={entry.id}
                  className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6"
                >
                  <div className="min-w-0">
                    <p className="truncate font-body text-sm font-bold">
                      {entry.propertyTitle}
                    </p>
                    <p className="mt-1 font-body text-xs text-white/60">
                      {entry.tenant?.name ?? "Tenant"}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-display text-lg font-bold">
                      <PropertyPrice value={entry.amount} />
                    </p>
                    <StatusBadge
                      size="sm"
                      tone={ESCROW_STATUS_TONES[entry.status]}
                      className="mt-1"
                    >
                      {ESCROW_STATUS_LABELS[entry.status]}
                    </StatusBadge>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={WalletCards}
              title="No payment activity"
              description="Escrow records will appear after a tenant starts payment."
              variant="panel"
              tone="dark"
            />
          )}
          <Link
            href="/landlord/escrow"
            className="flex min-h-12 items-center justify-center gap-2 border-t border-white/10 px-5 font-body text-sm font-bold text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            View payments
            <ArrowRight size={16} />
          </Link>
        </section>
      </div>
    </motion.main>
  );
}
