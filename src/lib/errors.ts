// src/lib/errors.ts

// === Types

/**
 * Mirrors ErrorCode on the backend. Codes are the contract; the wording
 * below is ours. Never rename a member without changing the enum in the
 * backend to match.
 */
export type ApiErrorCode =
  | "INVALID_CREDENTIALS"
  | "EMAIL_NOT_VERIFIED"
  | "EMAIL_ALREADY_REGISTERED"
  | "RESET_CODE_INVALID"
  | "VERIFICATION_CODE_INVALID"
  | "OLD_PASSWORD_INCORRECT"
  | "SESSION_EXPIRED"
  | "IDENTITY_NOT_VERIFIED"
  | "IDENTITY_NAME_MISMATCH"
  | "NIN_CHECK_FAILED"
  | "BVN_CHECK_FAILED"
  | "SELFIE_CHECK_FAILED"
  | "FACE_MATCH_FAILED"
  | "UNDERAGE"
  | "PAYOUT_NAME_MISMATCH"
  | "PAYOUT_CODES_INVALID"
  | "LISTING_ROLE_MISMATCH"
  | "LISTING_NOT_OWNED"
  | "LISTING_COORDINATES_MISSING"
  | "LISTING_PROOF_NO_GPS"
  | "LISTING_PROOF_TOO_FAR"
  | "LISTING_PHOTO_DUPLICATE"
  | "LISTING_BILL_MISMATCH"
  | "BOOKING_DATES_INVALID"
  | "REVIEW_REQUIRES_COMPLETED_STAY"
  | "VIDEO_CALLS_UNAVAILABLE"
  | "ACCOUNT_HAS_OBLIGATIONS"
  // Listing removal
  | "LISTING_ARCHIVED"
  | "LISTING_HAS_HISTORY"
  | "LISTING_HAS_LIVE_ACTIVITY"
  // Property availability
  | "PROPERTY_NOT_VERIFIED"
  | "PROPERTY_UNAVAILABLE"
  // Bookings and tenancy
  | "BOOKING_ALREADY_STARTED"
  | "BOOKING_DISPUTE_OPEN"
  | "BOOKING_WRONG_RENTAL_MODE"
  | "RENTAL_REQUEST_DUPLICATE"
  | "TENANCY_ALREADY_CONFIRMED"
  | "GUEST_LIMIT_EXCEEDED"
  | "AGREEMENT_LOCKED"
  // Move-in
  | "MOVE_IN_DATE_IN_PAST"
  | "MOVE_IN_DATE_LOCKED"
  | "MOVE_IN_DATE_REQUIRED"
  | "MOVE_IN_PREFERENCE_INVALID"
  // Short stays
  | "SHORTLET_DATES_UNAVAILABLE"
  | "SHORTLET_MINIMUM_NIGHTS"
  // Payments and deposits
  | "PAYMENT_ALREADY_MADE"
  | "PAYMENT_NOT_DUE"
  | "PAYMENT_UNAVAILABLE"
  | "INSTALMENTS_UNAVAILABLE"
  | "REFUND_FAILED"
  | "DEPOSIT_NOT_HELD"
  | "DEPOSIT_CLAIM_WINDOW_CLOSED"
  | "COMPLIANCE_DETAILS_REQUIRED"
  // Reviews, reports and chat
  | "REVIEW_WINDOW_CLOSED"
  | "REPORT_DUPLICATE"
  | "CHAT_ATTACHMENT_UNAVAILABLE"
  // Virtual tour
  | "TOUR_PANORAMA_REJECTED"
  | "TOUR_PANORAMA_TOO_LARGE"
  | "TOUR_VALIDATOR_UNAVAILABLE"
  | "TOUR_DOOR_FIXED"
  | "TOUR_DOOR_CROSS_FLOOR"
  | "TOUR_DOOR_DUPLICATE"
  | "TOUR_PLAN_INVALID"
  | "TOUR_NOT_PUBLISHABLE"
  // Phone verification
  | "PHONE_CODE_INVALID"
  | "PHONE_IN_USE"
  | "PHONE_NOT_VERIFIED"
  | "PHONE_VERIFICATION_UNAVAILABLE"
  // Generic
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "VALIDATION_FAILED"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export interface ApiErrorPayload {
  code?: ApiErrorCode;
  message?: string;
  data?: unknown;
  success?: boolean;
}

// === Copy

/**
 * Shown whenever the reason belongs to us rather than to the person reading it.
 * A failure on our side, a proxy that cannot reach the API and an unrecognised
 * payload all read the same, because none of them are theirs to act on beyond
 * trying again.
 */
export const NETWORK_MESSAGE = "Network error. Please try again later.";

const GENERIC_MESSAGE = NETWORK_MESSAGE;

const ERROR_COPY: Record<ApiErrorCode, string> = {
  INVALID_CREDENTIALS:
    "Incorrect login credentials. Check your email and password and try again.",
  EMAIL_NOT_VERIFIED:
    "Verify your email address before logging in. Check your inbox for the code.",
  EMAIL_ALREADY_REGISTERED:
    "An account already uses that email. Log in instead.",
  RESET_CODE_INVALID:
    "That reset code is wrong or has expired. Request a new one.",
  VERIFICATION_CODE_INVALID:
    "That code is wrong or has expired. Request a new one.",
  OLD_PASSWORD_INCORRECT: "Your current password is wrong. Try again.",
  SESSION_EXPIRED: "Your session ended. Log in again to continue.",

  IDENTITY_NOT_VERIFIED: "Finish your identity check before you can do this.",
  IDENTITY_NAME_MISMATCH:
    "The name on that ID does not match your account name.",
  NIN_CHECK_FAILED:
    "We could not verify that NIN. Check the number and try again.",
  BVN_CHECK_FAILED:
    "We could not verify that BVN. Check the number and try again.",
  SELFIE_CHECK_FAILED:
    "That selfie did not pass the liveness check. Try again in good lighting.",
  FACE_MATCH_FAILED: "That selfie does not match the photo on your NIN record.",
  UNDERAGE: "You need to be 18 or older to use Rello.",
  PAYOUT_NAME_MISMATCH:
    "The name on that bank account does not match your verified name.",
  PAYOUT_CODES_INVALID:
    "Those amounts do not match the deposits we sent. Check your statement.",

  LISTING_ROLE_MISMATCH: "Your account cannot create this kind of listing.",
  LISTING_NOT_OWNED: "This listing belongs to someone else.",
  LISTING_COORDINATES_MISSING:
    "Set the property location on the listing before verifying it.",
  LISTING_PROOF_NO_GPS:
    "That photo has no location attached. Take it in the app with location turned on.",
  LISTING_PROOF_TOO_FAR: "Take the photo while standing at the property.",
  LISTING_PHOTO_DUPLICATE:
    "This photo already appears on another listing. Upload photos you took yourself.",
  LISTING_BILL_MISMATCH:
    "The name and address on that bill do not match this listing.",

  BOOKING_DATES_INVALID: "Choose an end date that comes after the start date.",
  REVIEW_REQUIRES_COMPLETED_STAY:
    "You can review a property once your stay is complete.",
  VIDEO_CALLS_UNAVAILABLE:
    "Video calls are not available right now. Send a message instead.",
  ACCOUNT_HAS_OBLIGATIONS:
    "This account still has something outstanding, so it cannot be deleted yet. Deactivate it instead.",
  // Listing removal
  LISTING_ARCHIVED:
    "This listing is archived, so it is not taking new activity.",
  LISTING_HAS_HISTORY:
    "This listing has bookings, viewings, offers, reviews or reports, so it can only be archived.",
  LISTING_HAS_LIVE_ACTIVITY:
    "This listing still has activity open. Answer, finish or cancel it first.",
  // Property availability
  PROPERTY_NOT_VERIFIED: "This home has not been verified yet.",
  PROPERTY_UNAVAILABLE: "This home is not taking bookings right now.",
  // Bookings and tenancy
  BOOKING_ALREADY_STARTED:
    "This has already begun, so it cannot be cancelled here. Report a problem from your booking instead.",
  BOOKING_DISPUTE_OPEN:
    "There is an open dispute on this booking, so it will be settled there.",
  BOOKING_WRONG_RENTAL_MODE:
    "This home is let by the night. Choose check-in and check-out dates instead.",
  RENTAL_REQUEST_DUPLICATE: "You already have an open request for this home.",
  TENANCY_ALREADY_CONFIRMED:
    "Every unit in this listing already has a confirmed tenant.",
  GUEST_LIMIT_EXCEEDED: "That is more guests than this home takes.",
  AGREEMENT_LOCKED:
    "Both of you have signed this agreement, so it cannot be changed.",
  // Move-in
  MOVE_IN_DATE_IN_PAST: "That move-in date has already passed.",
  MOVE_IN_DATE_LOCKED:
    "The payment on this tenancy has settled, so its move-in date is fixed.",
  MOVE_IN_DATE_REQUIRED: "Choose the day you want to move in.",
  MOVE_IN_PREFERENCE_INVALID: "Choose when you want to move in.",
  // Short stays
  SHORTLET_DATES_UNAVAILABLE:
    "Those dates are already taken. Choose different ones.",
  SHORTLET_MINIMUM_NIGHTS:
    "That stay is shorter than the minimum for this home.",
  // Payments and deposits
  PAYMENT_ALREADY_MADE:
    "The first payment has been made, so the plan is fixed.",
  PAYMENT_NOT_DUE: "The host has to accept before you choose how to pay.",
  PAYMENT_UNAVAILABLE: "The time to pay for this booking has run out.",
  INSTALMENTS_UNAVAILABLE: "This host does not accept that way of paying.",
  REFUND_FAILED:
    "That refund did not go through. Contact support and we will sort it.",
  DEPOSIT_NOT_HELD: "There is no deposit being held on this booking.",
  DEPOSIT_CLAIM_WINDOW_CLOSED:
    "The time to claim against this deposit has passed.",
  COMPLIANCE_DETAILS_REQUIRED:
    "Before a payment this size we need a few details from you.",
  // Reviews, reports and chat
  REVIEW_WINDOW_CLOSED: "The time to review this stay has closed.",
  REPORT_DUPLICATE:
    "You have already reported this listing. We are looking into it.",
  CHAT_ATTACHMENT_UNAVAILABLE: "This listing has no tour to share yet.",

  TOUR_PANORAMA_REJECTED:
    "That photo was not accepted. Read the reason above and try again.",
  TOUR_PANORAMA_TOO_LARGE:
    "That image is too large. Photos up to 25 MB are accepted.",
  TOUR_VALIDATOR_UNAVAILABLE:
    "The image check is offline right now. Try again in a moment.",
  TOUR_DOOR_FIXED: "The entry door cannot be moved, relinked or removed.",
  TOUR_DOOR_CROSS_FLOOR: "Doors can only link two rooms on the same floor.",
  TOUR_DOOR_DUPLICATE: "This room already has a door to that room.",
  TOUR_PLAN_INVALID:
    "That floor plan is not valid. Check for overlapping or unplaced rooms.",
  TOUR_NOT_PUBLISHABLE:
    "This tour is not ready to publish yet. Check the blockers above.",

  PHONE_CODE_INVALID: "That code is not right. Check the text and try again.",
  PHONE_IN_USE: "That number is verified on another Rello account.",
  PHONE_NOT_VERIFIED: "Confirm a new number with the code we text you.",
  PHONE_VERIFICATION_UNAVAILABLE:
    "Phone verification is not available right now. Try again later.",

  NOT_FOUND: "We could not find that.",
  FORBIDDEN: "You do not have access to this.",
  VALIDATION_FAILED: "Check the highlighted fields and try again.",
  RATE_LIMITED: "Too many attempts. Wait a minute and try again.",
  INTERNAL_ERROR: GENERIC_MESSAGE,
};

// === Helpers

function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return typeof value === "string" && value in ERROR_COPY;
}

export function isApiErrorPayload(value: unknown): value is ApiErrorPayload {
  return value !== null && typeof value === "object";
}

/**
 * Turns whatever the API returned into a sentence worth showing someone.
 * Prefers the backend message when it carries a known code, because those
 * are already written for humans and may include a computed detail. Anything
 * without a recognised code, and anything that failed on our side, is treated
 * as internal text and never shown.
 */
export function resolveApiError(
  payload: unknown,
  fallback: string = GENERIC_MESSAGE,
): string {
  if (!isApiErrorPayload(payload)) {
    return fallback;
  }

  const code = "code" in payload ? payload.code : undefined;

  // Without a recognised code there is no way to tell our own wording from a
  // stack trace, a proxy failure or a provider's text, so none of it is shown.
  if (!isApiErrorCode(code)) {
    return fallback;
  }

  // A failure on our side describes our problem, not theirs, whatever it says
  if (code === "INTERNAL_ERROR") {
    return NETWORK_MESSAGE;
  }

  const fieldReasons = collectFieldReasons(
    "data" in payload ? payload.data : undefined,
  );

  if (fieldReasons) {
    return fieldReasons;
  }

  const message = "message" in payload ? payload.message : undefined;

  if (typeof message === "string" && message.trim()) {
    return message;
  }

  return ERROR_COPY[code];
}

/** Bean validation answers with a field-to-reason map. Anything else is not one. */
function collectFieldReasons(value: unknown): string | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const reasons = Object.values(value).filter(
    (reason): reason is string => typeof reason === "string" && !!reason.trim(),
  );

  return reasons.length > 0 ? reasons.join(" ") : null;
}

export function getErrorCopy(code: ApiErrorCode): string {
  return ERROR_COPY[code];
}
