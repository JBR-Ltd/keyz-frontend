"use client";

import { LifeBuoy } from "lucide-react";
import Link from "next/link";
import type { ReactElement } from "react";
import { useAuthentication } from "@/components/auth/AuthProvider";

export default function PolicyFeedback(): ReactElement {
  const role = useAuthentication().user?.role ?? null;
  // Every role has its own support inbox; signed out visitors use the contact page
  const href = role ? `/${role.toLowerCase()}/support` : "/contact";

  return (
    <aside className="mt-12 flex flex-col gap-4 rounded-2xl bg-surface-soft p-6 sm:flex-row sm:items-center sm:justify-between">
      <p className="font-body text-sm leading-6 text-muted">
        Something here not matching what the product does? Tell us. A policy
        that is not true is worse than no policy.
      </p>
      <Link
        href={href}
        className="inline-flex shrink-0 items-center justify-center gap-2 rounded bg-primary px-5 py-3 font-accent text-xs font-bold uppercase tracking-[0.16em] text-white transition-all duration-200 ease-in-out hover:bg-accent hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <LifeBuoy size={16} aria-hidden="true" />
        Contact support
      </Link>
    </aside>
  );
}
