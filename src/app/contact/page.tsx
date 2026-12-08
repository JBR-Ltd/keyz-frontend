import { ChevronLeft, Mail } from "lucide-react";
import Link from "next/link";
import type { ReactElement } from "react";
import BackButton from "@/components/navigation/BackButton";
import ContactForm from "@/components/public/ContactForm";
import { siteUrl } from "@/lib/seoProperties";

const SUPPORT_EMAIL = "info@rello.online";

export const metadata = {
  title: "Contact us",
  description:
    "Questions about a home, a payment or your account? Write to the Rello team.",
  alternates: { canonical: `${siteUrl()}/contact` },
};

export default function ContactPage(): ReactElement {
  return (
    <main className="min-h-screen bg-surface-soft px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
      <div className="mx-auto max-w-3xl">
        <BackButton
          fallbackHref="/"
          className="mb-6 inline-flex min-h-11 items-center gap-2 font-body text-sm font-bold text-muted transition-colors duration-200 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ChevronLeft size={17} aria-hidden="true" />
          Back
        </BackButton>
        <p className="font-accent text-xs font-bold uppercase tracking-[0.25em] text-accent-alt">
          Talk to a person
        </p>
        <h1 className="mt-4 font-display text-4xl font-bold leading-tight text-primary sm:text-5xl">
          Contact us
        </h1>
        <p className="mt-4 max-w-2xl font-body text-base leading-7 text-muted">
          Questions about a home, a payment or your account? Send us a message
          and the Rello team will reply by email.
        </p>

        <div className="mt-10">
          <ContactForm />
        </div>

        <div className="mt-8 flex flex-col gap-2 font-body text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2">
            <Mail size={16} className="text-accent-alt" aria-hidden="true" />
            Prefer email?{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-bold text-primary underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {SUPPORT_EMAIL}
            </a>
          </p>
          <Link
            href="/policies"
            className="font-bold text-primary underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Read our policies
          </Link>
        </div>
      </div>
    </main>
  );
}
