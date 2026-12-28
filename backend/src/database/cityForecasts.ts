import { database } from './connection';
import { insertRows } from './rows';

export interface CityForecast {
  city: string;
  feelsLike: number;
  loadedAt: Date;
}

/** `askedCity` is the city as the user typed it, in lower case. */
export async function getCityForecast(askedCity: string): Promise<CityForecast | null> {
  const [row] = await database.query<{ city: string; feels_like: number; loaded_at: string }>(
    'SELECT city, feels_like, loaded_at FROM city_forecasts WHERE asked_city = $1',
    [askedCity]
  );
  return row ? { city: row.city, feelsLike: row.feels_like, loadedAt: new Date(row.loaded_at) } : null;
}

export async function saveCityForecast(askedCity: string, { city, feelsLike, loadedAt }: CityForecast): Promise<void> {
  const row = { asked_city: askedCity, city, feels_like: feelsLike, loaded_at: loadedAt.toISOString() };
  await insertRows('city_forecasts', [row], { replaceOn: 'asked_city' });
}
