
"use client";

import { APIProvider } from "@vis.gl/react-google-maps";

export function MapsProvider({ children }: { children: React.ReactNode }) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  if (!apiKey) {
    console.warn("Google Maps API Key is missing. The map will not be loaded. Please add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to your .env.local file.");
    return <>{children}</>;
  }

  return <APIProvider apiKey={apiKey}>{children}</APIProvider>;
}
