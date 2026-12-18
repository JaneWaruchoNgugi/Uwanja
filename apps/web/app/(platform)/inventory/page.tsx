import type { Metadata } from "next";
import { AuthGate } from "@/components/layout/AuthGate";
import { PageTitle } from "@/components/layout/PageTitle";
import { GarageView } from "./GarageView";

export const metadata: Metadata = { title: "Garage" };

export default function InventoryPage() {
  return (
    <>
      <PageTitle title="Garage" description="Paint your nganya. Buy liveries with Shillings you earn or Kibo Gems, then equip one for your next run." />
      <AuthGate>
        <GarageView />
      </AuthGate>
    </>
  );
}
