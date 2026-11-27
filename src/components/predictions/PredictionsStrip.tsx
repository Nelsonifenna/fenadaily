import { getAllPredictions } from "@/predictions/data";
import { effectiveStatus } from "@/predictions/logic";
import { SectionHeader } from "@/components/SectionHeader";
import { PredictionCard } from "./PredictionCard";

/**
 * "Latest predictions" band for the homepage and football section. Renders
 * nothing at all until predictions exist, so it can't leave an empty block
 * on those pages. Open (pending) predictions are shown first.
 */
export async function PredictionsStrip({ limit = 3, eyebrow = "Predictions", title = "Today's football predictions" }: { limit?: number; eyebrow?: string; title?: string }) {
  const all = await getAllPredictions();
  if (all.length === 0) return null;
  const pending = all.filter((p) => effectiveStatus(p) === "pending");
  const items = [...pending, ...all.filter((p) => effectiveStatus(p) !== "pending")].slice(0, limit);
  return (
    <section aria-label="Latest football predictions">
      <SectionHeader eyebrow={eyebrow} title={title} href="/predictions" hrefLabel="All predictions" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((p) => (
          <PredictionCard key={p.slug} prediction={p} showImage={false} />
        ))}
      </div>
    </section>
  );
}
