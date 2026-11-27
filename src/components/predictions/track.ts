// Analytics shim. The site has no analytics configured today, so this is a
// no-op — it forwards to Google Analytics only if a gtag() is ever added to
// the page. No identifiers or personal data are collected here: only the
// event name and the prediction slug / share target.
type Gtag = (command: "event", name: string, params?: Record<string, string>) => void;

export function track(event: string, params: Record<string, string> = {}): void {
  if (typeof window === "undefined") return;
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (typeof gtag === "function") {
    try {
      gtag("event", event, params);
    } catch {
      /* never let analytics break the UI */
    }
  }
}
