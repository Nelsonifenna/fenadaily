import { PredictionsSubNav } from "@/components/predictions/PredictionsSubNav";
import { ResponsibleGamblingNotice } from "@/components/predictions/ui";

export default function PredictionsLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[linear-gradient(160deg,#08111f_0%,#0d1623_50%,#020617_100%)] text-white">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8 lg:px-8 lg:py-12">
        <PredictionsSubNav />
        {children}
        <div className="mt-12">
          <ResponsibleGamblingNotice />
        </div>
      </div>
    </main>
  );
}
