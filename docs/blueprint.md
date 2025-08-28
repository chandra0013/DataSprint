# **App Name**: FleetFlow Optimizer

## Core Features:

- Data Input: User inputs a map region, vehicle locations, and delivery demand points (addresses or coordinates).
- Address Geocoding: Converts all addresses to coordinates using the Mapbox Geocoding API.
- Vehicle Assignment: Assigns vehicles to demand locations using an optimization algorithm (Greedy nearest-vehicle to start). Considers vehicle location, number of parcels, traffic, and weather to support multiple deliveries per vehicle, also identifies idle vehicles.
- Route Optimization: Computes optimized routes for assigned vehicles using Mapbox Directions API, factoring in traffic and weather data.
- Interactive Map: Displays vehicles with assigned routes, idle vehicles, and delivery points on an interactive map using Mapbox Maps API. Route lines are color-coded.
- Assignment Table: Provides a table showing Vehicle ID, Assigned Deliveries, Route Info, and Estimated Delivery Time.
- AI Explanations: LLM acts as a tool, providing concise, human-readable reasoning for each vehicle assignment and route choice using Gemini or OpenAI.

## Style Guidelines:

- Primary color: Deep blue (#2E3192) to evoke a sense of trust, efficiency, and reliability.
- Background color: Light blue (#D4DAF7), a desaturated version of the primary color that offers a calming backdrop.
- Accent color: Purple (#922E8B) to provide contrast for key interactive elements and alerts.
- Font pairing: 'Space Grotesk' (sans-serif) for headlines and 'Inter' (sans-serif) for body text to combine a modern, techy feel with readability.
- Code Font: 'Source Code Pro' (monospace) to display code snippets.
- Use clear and concise icons to represent vehicles, delivery points, traffic, and weather conditions. Follow a consistent style, using the Phosphor icon set from Google Fonts.
- Implement smooth transitions and animations for map interactions such as zooming, route updates, and vehicle movements. Animated vehicle markers, pulsing pickup pins, heatmap fade-in/out.