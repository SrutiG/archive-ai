/** Open-Meteo, which is free for apps that earn no money and needs no key. It gets a city's name and nothing else. */
const PLACES_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

const REQUEST_TIMEOUT_MS = 5_000;
const FORECAST_DAYS = 3;
const REUSE_FORECAST_MS = 3 * 60 * 60 * 1000;

interface City {
  name: string;
  latitude: number;
  longitude: number;
}

export interface CityWeather {
  city: string;
  /** In °F, over the next days, day and night. */
  feelsLike: number;
}

const forecasts = new Map<string, { weather: CityWeather; expiresAt: number }>();

/** Returns null for a city that is not known. Throws when the service cannot be reached. */
export async function findCity(city: string): Promise<City | null> {
  // An address or a postal code says more about someone than the weather needs
  if (/\d/.test(city)) {
    return null;
  }
  const { results } = await ask<{ results?: City[] }>(PLACES_URL, { name: city, count: '1' });
  return results?.[0] ?? null;
}

/** Returns null for a city that is not known. Throws when the service cannot be reached. */
export async function getWeather(cityName: string): Promise<CityWeather | null> {
  const key = cityName.toLowerCase();
  const known = forecasts.get(key);
  if (known && known.expiresAt > Date.now()) {
    return known.weather;
  }

  const city = await findCity(cityName);
  if (!city) {
    return null;
  }
  const { daily } = await ask<{ daily: { apparent_temperature_mean: number[] } }>(FORECAST_URL, {
    latitude: String(city.latitude),
    longitude: String(city.longitude),
    daily: 'apparent_temperature_mean',
    temperature_unit: 'fahrenheit',
    timezone: 'auto',
    forecast_days: String(FORECAST_DAYS),
  });
  const days = daily.apparent_temperature_mean;
  const weather = { city: city.name, feelsLike: days.reduce((sum, day) => sum + day, 0) / days.length };
  forecasts.set(key, { weather, expiresAt: Date.now() + REUSE_FORECAST_MS });
  return weather;
}

async function ask<Answer>(address: string, params: Record<string, string>): Promise<Answer> {
  const url = `${address}?${new URLSearchParams(params)}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`Open-Meteo answered ${response.status}`);
  }
  return (await response.json()) as Answer;
}
