"use client";

import { ConvexProvider, ConvexReactClient } from "convex/react";

export const isConvexConfigured = Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);

const convexClient = process.env.NEXT_PUBLIC_CONVEX_URL
  ? new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL)
  : null;

export function ConvexClientProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  if (!convexClient) return children;
  return <ConvexProvider client={convexClient}>{children}</ConvexProvider>;
}
