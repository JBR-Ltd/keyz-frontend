import type { ReactElement } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Footer from "@/components/Footer";
import HeroSection from "@/components/HeroSection";
import HowItWorks from "@/components/HowItWorks";
import Navbar from "@/components/Navbar";
import PropertyPrice from "@/components/property/PropertyPrice";
import ResilientPropertyImage from "@/components/property/ResilientPropertyImage";
import {
  citySlug,
  getFeaturedRentals,
  getRentalCities,
  propertyPath,
  siteUrl,
  structuredDataJson,
  type SeoProperty,
} from "@/lib/seoProperties";

/** What a landlord or agent actually does, in the order the product makes them do it. */
const HOST_STEPS = [
  {
    title: "List it",
    body: "Add photos, the rent and your terms. A virtual tour is optional and helps renters decide faster.",
  },
  {
    title: "Get it checked",
    body: "Upload a utility bill for the address. When the name and address match, the listing goes live on its own.",
  },
  {
    title: "Get paid",
    body: "The renter pays Rello, not you. The money is released to your bank once they have moved in.",
  },
];

interface EditorialListingProps {
  property: SeoProperty;
}

function rentalPeriodLabel(property: SeoProperty): string {
  switch (property.rentalMode) {
    case "MONTHLY":
      return "Monthly rental";
    case "SHORT_STAY":
      return "Shortlet";
    default:
      return "Annual rental";
  }
}

function EditorialListing({ property }: EditorialListingProps): ReactElement {
  const location =
    [property.area, property.city].filter(Boolean).join(", ") ||
    property.address;

  return (
    <article className="w-full shrink-0 snap-start sm:w-[23rem] md:w-[calc(50%_-_0.625rem)] lg:w-[calc(33.333%_-_1.167rem)]">
      <Link
        href={propertyPath(property)}
        aria-label={`View ${property.title}`}
        className="group block rounded-[1.5rem] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4"
      >
        <div className="relative aspect-[16/11] overflow-hidden rounded-[1.25rem] bg-surface-soft">
          <ResilientPropertyImage
            src={property.images[0]?.url}
            alt={property.title}
            fill
            sizes="(min-width: 1024px) 27rem, (min-width: 768px) 50vw, calc(100vw - 3rem)"
            className="object-cover transition-transform duration-700 ease-out motion-reduce:transition-none group-hover:scale-[1.025]"
          />
        </div>

        <div className="pt-4">
          <p className="font-body text-lg font-bold text-primary">
            <PropertyPrice
              value={property.price ?? 0}
              listingType="FOR_RENT"
              rentalMode={property.rentalMode ?? undefined}
            />
          </p>
          <h3 className="mt-1 truncate font-display text-xl font-bold leading-tight text-primary transition-colors group-hover:text-accent-alt">
            {property.title}
          </h3>
          <p className="mt-1 truncate font-body text-sm text-muted">
            {location}
          </p>
          <p className="mt-2 font-body text-sm text-muted">
            {rentalPeriodLabel(property)} · {property.bedrooms} bedrooms ·{" "}
            {property.bathrooms} bathrooms
          </p>
        </div>
      </Link>
    </article>
  );
}

export default async function MarketingLandingPage(): Promise<ReactElement> {
  const [properties, cities] = await Promise.all([
    getFeaturedRentals(6),
    getRentalCities(),
  ]);
  const cityLinks = cities
    .filter((city) => city.toLowerCase() !== "other")
    .slice(0, 4)
    .map((city) => ({
      href: `/rent/${citySlug(city)}`,
      label: `Homes in ${city}`,
    }));
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: "Rello",
        url: siteUrl(),
        potentialAction: {
          "@type": "SearchAction",
          target: `${siteUrl()}/browse?query={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "Organization",
        name: "Rello",
        url: siteUrl(),
        logo: `${siteUrl()}/icon.svg`,
        sameAs: [
          "https://www.linkedin.com/company/rello-jbr/",
          "https://www.instagram.com/rello.jbr",
          "https://www.facebook.com/profile.php?id=61590472272578",
          "https://x.com/rello_online",
        ],
      },
    ],
  };
  return (
    <main className="min-h-screen bg-bg text-primary">
      <Navbar />
      <HeroSection />

      <section
        className="px-5 pb-16 pt-8 sm:px-8 sm:pb-20 sm:pt-10 lg:px-10 lg:pb-24"
        aria-labelledby="available-homes-heading"
      >
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2
                id="available-homes-heading"
                className="font-display text-3xl font-bold leading-tight text-primary sm:text-4xl"
              >
                Homes available now
              </h2>
              <p className="mt-2 font-body text-sm text-muted">
                Explore verified rentals and shortlets ready for your search.
              </p>
            </div>
            <Link
              href="/browse"
              className="inline-flex min-h-11 w-fit items-center gap-2 border-b border-primary font-body text-sm font-bold text-primary transition-colors hover:border-accent hover:text-accent-alt focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Explore every home
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>

          {properties.length > 0 ? (
            <div className="mt-7 flex snap-x snap-mandatory scroll-px-1 gap-5 overflow-x-auto px-1 pb-5 md:flex-wrap md:justify-center md:overflow-visible md:px-0 md:pb-0 lg:gap-7">
              {properties.map((property) => (
                <EditorialListing key={property.id} property={property} />
              ))}
            </div>
          ) : (
            <div className="mt-12 flex flex-col gap-6 border-y border-border py-10 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-display text-2xl font-bold text-primary">
                  The live preview is resting for a moment.
                </h3>
                <p className="mt-2 max-w-xl font-body text-sm leading-6 text-muted">
                  Open the full catalogue to continue looking for your next
                  home.
                </p>
              </div>
              <Link
                href="/browse"
                className="inline-flex min-h-11 w-fit items-center gap-2 border-b border-primary font-body text-sm font-bold text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                Open Browse
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      </section>

      <HowItWorks />

      <section
        id="for-hosts"
        className="scroll-mt-14 px-5 py-14 sm:px-8 sm:py-16 lg:px-10 lg:py-20"
      >
        <div className="mx-auto grid max-w-7xl gap-10 border-t border-primary/15 pt-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16 lg:pt-14">
          <div>
            <h2 className="font-display text-[2rem] font-bold leading-[1.1] text-primary sm:text-5xl">
              Letting a home? List it on Rello.
            </h2>
            <p className="mt-4 max-w-md font-body text-base leading-7 text-muted">
              Renters here can only book homes we have checked, and their rent
              waits safely with Rello until they move in. You deal with fewer
              time-wasters and get paid without chasing anyone.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
              <Link
                href="/register?role=LANDLORD"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-7 font-body text-sm font-bold text-white transition-colors hover:bg-accent hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
              >
                List a property
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link
                href="/register?role=AGENT"
                className="inline-flex min-h-12 items-center justify-center font-body text-sm font-bold text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-0"
              >
                I am an agent
              </Link>
            </div>
          </div>

          <ol className="grid gap-0 sm:grid-cols-3 sm:gap-8">
            {HOST_STEPS.map((step, index) => (
              <li
                key={step.title}
                className="border-t border-primary/15 py-5 first:border-t-0 first:pt-0 sm:border-t-0 sm:py-0"
              >
                <span className="font-display text-4xl font-bold text-accent-alt">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-2 font-body text-lg font-bold text-primary">
                  {step.title}
                </h3>
                <p className="mt-1.5 font-body text-sm leading-6 text-muted">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <Footer cityLinks={cityLinks} />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: structuredDataJson(structuredData) }}
      />
    </main>
  );
}
