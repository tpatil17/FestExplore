import type { Metadata } from "next";
import "./globals.css";
import { ConvexClientProvider } from "./ConvexClientProvider";

export const metadata: Metadata = {
  metadataBase: new URL("https://dynamic-rendezvous.invalid"),
  title: "Rendezvous — Outside Lands",
  description: "A smarter way for festival groups to split, explore, and reconnect.",
  openGraph: {
    title: "Rendezvous — Outside Lands",
    description: "See what you love. Find your people—and the smartest way back together.",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Rendezvous festival paths reconnecting at a shared meeting point" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Rendezvous — Outside Lands",
    description: "See what you love. Find your people—and the smartest way back together.",
    images: ["/og.png"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body><ConvexClientProvider>{children}</ConvexClientProvider></body>
    </html>
  );
}
