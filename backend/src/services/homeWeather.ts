import * as db from '../database';
import { log } from '../shared/log';
import { getWeather, type CityWeather } from './weather';

/** Null without a city, and also when the weather cannot be loaded, because everything that uses it works without. */
export async function getWeatherAtHome(userId: string): Promise<CityWeather | null> {
  const city = (await db.getProfile(userId))?.city;
  if (!city) {
    return null;
  }
  return getWeather(city).catch(error => {
    log.warn('Could not load the weather at home', error);
    return null;
  });
}
