import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { PendingIconSwap } from "@/components/ui/pending-link";
import PolicyFeedback from "@/components/public/PolicyFeedback";
import { POLICIES, findPolicy } from "@/lib/policies";
import { siteUrl } from "@/lib/seoProperties";

interface PolicyPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams(): { slug: string }[] {
  return POLICIES.map((policy) => ({ slug: policy.slug }));
}

export async function generateMetadata({ params }: PolicyPageProps) {
  const policy = findPolicy((await params).slug);

  return policy
    ? {
        title: policy.title,
        description: policy.summary,
        alternates: {
          canonical: `${siteUrl()}/policies/${policy.slug}`,
        },
      }
    : {
        title: "Policy",
        robots: { follow: false, index: false },
      };
}

export default async function PolicyPage({
  params,
}: PolicyPageProps): Promise<ReactElement> {
  const policy = findPolicy((await params).slug);

  if (!policy) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-surface-soft px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
      <article className="mx-auto max-w-3xl">
        <Link
          href="/policies"
          className="inline-flex min-h-11 items-center gap-2 font-body text-sm font-bold text-muted transition-colors duration-200 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <PendingIconSwap size={17}>
            <ChevronLeft size={17} aria-hidden="true" />
          </PendingIconSwap>
          All policies
        </Link>

        <h1 className="mt-6 font-display text-4xl font-bold leading-tight text-primary sm:text-5xl">
          {policy.title}
        </h1>
        <p className="mt-4 font-body text-base leading-7 text-muted">
          {policy.summary}
        </p>
        <p className="mt-2 font-body text-sm text-muted">
          Last updated {policy.updated}
        </p>

        <div className="mt-10 grid gap-8">
          {policy.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="font-display text-2xl font-bold text-primary">
                {section.heading}
              </h2>
              {section.body.map((paragraph) => (
                <p
                  key={paragraph.slice(0, 40)}
                  className="mt-3 font-body text-base leading-7 text-muted"
                >
                  {paragraph}
                </p>
              ))}
              {section.bullets ? (
                <ul className="mt-4 grid gap-2">
                  {section.bullets.map((bullet) => (
                    <li
                      key={bullet}
                      className="flex gap-3 font-body text-base leading-7 text-muted"
                    >
                      <span
                        className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-alt"
                        aria-hidden="true"
                      />
                      {bullet}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </div>

        <PolicyFeedback />
      </article>
    </main>
  );
}
