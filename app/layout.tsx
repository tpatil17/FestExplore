import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rendezvous — Outside Lands",
  description: "A smarter way for festival groups to split, explore, and reconnect.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
