'use server';

// A mock weather service that simulates real-time weather conditions.
// In a real application, this would call a weather API.

export type WeatherData = {
  summary: string;
  delayFactor: number; // e.g., 1.0 for no delay, 1.25 for 25% delay
};

const weatherConditions = [
  { summary: 'Clear skies', delayFactor: 1.0 },
  { summary: 'Light clouds', delayFactor: 1.05 },
  { summary: 'Partly cloudy', delayFactor: 1.1 },
  { summary: 'Heavy clouds', delayFactor: 1.15 },
  { summary: 'Light rain', delayFactor: 1.2 },
  { summary: 'Moderate rain', delayFactor: 1.3 },
  { summary: 'Heavy rain and thunderstorms', delayFactor: 1.5 },
];

/**
 * Gets simulated weather data for a given location.
 * The weather is "determined" by the longitude of the location
 * to provide a pseudo-random but consistent result for the same place.
 * @param position The latitude and longitude of the location.
 * @returns A promise that resolves to the weather data.
 */
export async function getWeather(position: {
  lat: number;
  lng: number;
}): Promise<WeatherData> {
  // Use the longitude to pick a condition pseudo-randomly.
  // The decimal part of the longitude provides a consistent "random" value for a given place.
  const index = Math.floor(
    (Math.abs(position.lng) * 1000) % weatherConditions.length
  );
  
  const selectedCondition = weatherConditions[index];

  return Promise.resolve(selectedCondition);
}
