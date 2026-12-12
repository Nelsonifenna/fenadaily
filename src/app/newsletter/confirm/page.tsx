import { ConfirmForm } from "./ConfirmForm";
import { normaliseEmail, verifyConfirmationToken } from "@/lib/newsletter-confirm";

// Server component so the confirmation form renders (and submits via the
// server action) even with JavaScript disabled — previously the whole page
// was client-side useSearchParams, leaving no-JS visitors on "Loading…".
export default async function ConfirmSubscriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; token?: string }>;
}) {
  const params = await searchParams;
  const email = params.email ?? "";
  const token = params.token ?? "";
  // Distinguish missing from invalid/expired in the wording. Safe: this only
  // tells the link holder what the confirm action would tell them anyway.
  const linkValid =
    Boolean(email && token) &&
    verifyConfirmationToken(normaliseEmail(email), token.trim());

  return (
    <main className="text-white">
      <div className="mx-auto max-w-lg px-4 py-16 sm:py-24 lg:px-8">
        <div className="card-fd pt-6">
          <p className="kicker">Newsletter</p>
          <h1 className="mt-3 text-2xl font-bold text-white sm:text-3xl">
            Confirm your subscription
          </h1>
          <div className="mt-6">
            <ConfirmForm email={email} token={token} linkValid={linkValid} />
          </div>
        </div>
      </div>
    </main>
  );
}
