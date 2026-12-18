import type { Metadata } from "next";
import { PageTitle } from "@/components/layout/PageTitle";
import { DiscoverView } from "./DiscoverView";

export const metadata: Metadata = { title: "Discover" };

export default function DiscoverPage() {
  return (
    <>
      <PageTitle title="Discover" description="From the Nairobi expressway to the Mara and the Lamu archipelago." />
      <DiscoverView />
    </>
  );
}
