import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Confirm your subscription",
  robots: { index: false, follow: false },
};

export default function ConfirmSubscriptionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
