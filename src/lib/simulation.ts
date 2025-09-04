
// @ts-nocheck

export type TrafficData = {
    congestion: 'low' | 'medium' | 'high';
    travelTimeMultiplier: number;
};

export type WeatherData = {
    condition: 'clear' | 'cloudy' | 'rain' | 'storm';
    delayFactor: number;
};

/**
 * Calculates the distance between two points using the Haversine formula.
 * @param pos1 - The first position { lat, lng }.
 * @param pos2 - The second position { lat, lng }.
 * @returns The distance in kilometers.
 */
export function calculateDistance(
    pos1: { lat: number; lng: number },
    pos2: { lat: number; lng: number }
): number {
    const R = 6371; // Earth's radius in kilometers
    const dLat = ((pos2.lat - pos1.lat) * Math.PI) / 180;
    const dLon = ((pos2.lng - pos1.lng) * Math.PI) / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((pos1.lat * Math.PI) / 180) *
        Math.cos((pos2.lat * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

/**
 * Simulates traffic data for a given location.
 * @param position - The location { lat, lng }.
 * @returns Simulated traffic data.
 */
export function getSimulatedTraffic(position: { lat: number; lng: number }): TrafficData {
    // Simple simulation based on location coordinates
    const trafficLevels: TrafficData[] = [
        { congestion: 'low', travelTimeMultiplier: 1.0 },
        { congestion: 'medium', travelTimeMultiplier: 1.3 },
        { congestion: 'high', travelTimeMultiplier: 1.8 },
    ];
    const index = Math.floor(Math.abs(position.lat * 100)) % 3;
    return trafficLevels[index];
}

/**
 * Simulates weather data for a given location.
 * @param position - The location { lat, lng }.
 * @returns Simulated weather data.
 */
export function getSimulatedWeather(position: { lat: number; lng: number }): WeatherData {
    // Simple simulation based on location coordinates
    const weatherConditions: WeatherData[] = [
        { condition: 'clear', delayFactor: 1.0 },
        { condition: 'cloudy', delayFactor: 1.1 },
        { condition: 'rain', delayFactor: 1.2 },
        { condition: 'storm', delayFactor: 1.5 },
    ];
    const index = Math.floor(Math.abs(position.lng * 100)) % 4;
    return weatherConditions[index];
}
