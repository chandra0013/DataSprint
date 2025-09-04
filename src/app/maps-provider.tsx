"use client";

import { APIProvider } from "@vis.gl/react-google-maps";

export function MapsProvider({ children }: { children: React.ReactNode }) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  if (!apiKey) {
    return (
      <div className="h-screen w-screen flex items-center justify-center">
        <div className="p-4 bg-red-800/20 border border-red-500 rounded-md text-red-200">
          <h2 className="font-bold">Google Maps API Key is missing.</h2>
          <p>Please add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to your .env file.</p>
        </div>
      </div>
    );
  }

  return <APIProvider apiKey={apiKey}>{children}</APIProvider>;
}
