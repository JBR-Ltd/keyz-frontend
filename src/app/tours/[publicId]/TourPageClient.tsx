// src/app/tours/[publicId]/TourPageClient.tsx
//
// The client shell for the standalone tour page. Loads the public bundle
// from the anonymous endpoint and hands it to TourShell in fullscreen mode.

"use client";

import { useEffect, useState, type ReactElement } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Share2 } from "lucide-react";
import TourShell from "@/components/tour/TourShell";
import ShareDialog from "@/components/public/ShareDialog";
import { getPublicTour } from "@/lib/api/tours";
import { buildPublicShareUrl } from "@/lib/share";
import type { PublicTour } from "@/lib/types/tour";
import { PendingIconSwap } from "@/components/ui/pending-link";
import BackButton from "@/components/navigation/BackButton";

interface TourPageClientProps {
  publicId: string;
}

export default function TourPageClient({
  publicId,
}: TourPageClientProps): ReactElement {
  const [tour, setTour] = useState<PublicTour | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isShareOpen, setIsShareOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const next = await getPublicTour(publicId);
        if (!active) return;
        setTour(next);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load tour");
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [publicId]);

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0a1622]">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </main>
    );
  }

  const hasAnyPanorama = tour?.floors.some((floor) =>
    floor.rooms.some((room) => room.panorama !== null),
  );

  if (error || !tour || !hasAnyPanorama) {
    return (
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="font-display text-2xl font-bold text-primary">
          This tour isn&apos;t available yet
        </h1>
        <p className="font-body text-sm leading-6 text-muted">
          The host hasn&apos;t published it, or the listing isn&apos;t live
          yet. You can still look at the listing and request a viewing.
        </p>
        <Link
          href={`/property/${publicId}`}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-6 font-body text-sm font-bold text-white"
        >
          <PendingIconSwap size={15}>
            <ArrowLeft size={15} />
          </PendingIconSwap>
          Back to listing
        </Link>
      </main>
    );
  }

  const previewImage = tour.floors
    .flatMap((floor) => floor.rooms)
    .find((room) => room.panorama !== null)?.panorama?.url;
  const shareContent = {
    kind: "tour" as const,
    title: `Virtual tour of ${tour.propertyName}`,
    description: `Explore ${tour.propertyName} with a virtual tour on Rello.`,
    url: buildPublicShareUrl(
      `/tours/${encodeURIComponent(tour.propertyPublicId)}`,
    ),
    imageUrl: previewImage,
  };

  return (
    <main className="flex h-screen w-full flex-col overflow-hidden bg-[#0a1622]">
      <header className="flex shrink-0 items-center gap-3 px-4 pb-2 pt-4">
        <BackButton
          fallbackHref={`/property/${tour.propertyPublicId}`}
          aria-label="Back"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-primary/70 text-white backdrop-blur-md transition-colors hover:bg-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeft size={17} aria-hidden="true" />
        </BackButton>
        <div className="min-w-0 flex-1">
          <p className="font-accent text-[10px] font-bold uppercase tracking-[0.2em] text-sky-200/70">
            Virtual tour
          </p>
          <h1 className="truncate font-display text-lg font-bold text-white">
            {tour.propertyName}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setIsShareOpen(true)}
          aria-label="Share this virtual tour"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-primary/70 text-white backdrop-blur-md transition-colors hover:bg-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Share2 size={18} aria-hidden="true" />
        </button>
      </header>
      <div className="relative min-h-0 flex-1">
        <TourShell tour={tour} />
      </div>
      <ShareDialog
        open={isShareOpen}
        content={shareContent}
        onClose={() => setIsShareOpen(false)}
      />
    </main>
  );
}
