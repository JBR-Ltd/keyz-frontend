import type { ReactElement } from "react";
import CreateListingForm from "@/components/listings/CreateListingForm";

interface CreateListingPageProps {
  searchParams: Promise<{
    draft?: string | string[];
    step?: string | string[];
  }>;
}

export default async function LandlordCreateListingPage({
  searchParams,
}: CreateListingPageProps): Promise<ReactElement> {
  const { draft, step } = await searchParams;
  const initialListingId = typeof draft === "string" ? draft : undefined;

  return (
    <CreateListingForm
      initialListingId={initialListingId}
      initialStep={typeof step === "string" ? step : undefined}
      experience="guided"
      role="landlord"
    />
  );
}
