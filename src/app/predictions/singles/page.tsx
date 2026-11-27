import type { Metadata } from "next";
import { ListingPage } from "@/components/predictions/ListingPage";
import { getAllPredictionsStrict as getAllPredictions } from "@/predictions/data";
import { isSingle } from "@/predictions/logic";
import { hubMetadata } from "@/predictions/page-meta";

export const revalidate = 600;

const TITLE = "Single Football Predictions & Match Tips";
const DESC =
  "Single-match football predictions from Fena Daily: one selection per match with the market, odds and the analysis behind the pick.";

export async function generateMetadata(): Promise<Metadata> {
  const items = (await getAllPredictions()).filter(isSingle);
  return hubMetadata({ path: "/predictions/singles", title: TITLE, ogTitle: "Single Picks", description: DESC, indexable: items.length > 0 });
}

export default async function SinglesPage() {
  const items = (await getAllPredictions()).filter(isSingle);
  return (
    <ListingPage
      path="/predictions/singles"
      crumb="Singles"
      eyebrow="Single picks"
      heading="Single football predictions"
      intro="One match, one selection: match result, goals, BTTS and over/under picks, each with the reasoning behind it."
      items={items}
      archiveType="singles"
      emptyTitle="No single picks published yet"
    />
  );
}
