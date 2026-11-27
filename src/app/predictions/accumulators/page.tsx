import type { Metadata } from "next";
import { ListingPage } from "@/components/predictions/ListingPage";
import { getAllPredictionsStrict as getAllPredictions } from "@/predictions/data";
import { isAccumulator } from "@/predictions/logic";
import { hubMetadata } from "@/predictions/page-meta";

export const revalidate = 600;

const TITLE = "Football Accumulator Predictions & Booking Codes";
const DESC =
  "Daily and weekend football accumulator predictions from Fena Daily, with every selection, total odds, booking codes when available, and each ticket's result.";

export async function generateMetadata(): Promise<Metadata> {
  const items = (await getAllPredictions()).filter(isAccumulator);
  return hubMetadata({ path: "/predictions/accumulators", title: TITLE, ogTitle: "Accumulators", description: DESC, indexable: items.length > 0 });
}

export default async function AccumulatorsPage() {
  const items = (await getAllPredictions()).filter(isAccumulator);
  return (
    <ListingPage
      path="/predictions/accumulators"
      crumb="Accumulators"
      eyebrow="Accumulators"
      heading="Football accumulator predictions"
      intro="Multi-match tickets: daily and weekend accumulators with each selection, total odds and booking codes when available. Every leg must win for an accumulator to pay out."
      items={items}
      archiveType="accumulators"
      emptyTitle="No accumulators published yet"
    />
  );
}
