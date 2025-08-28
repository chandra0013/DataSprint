"use client";

import { APIProvider } from "@vis.gl/react-google-maps";
import type { ReactNode } from "react";

export function MapsProvider({ children }: { children: ReactNode }) {
  // Ensure you have NEXT_PUBLIC_GOOGLE_MAPS_API_KEY set in your .env.local file
  return (
    <APIProvider apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!}>
      {children}
    </APIProvider>
  );
}
