import { describe, expect, it } from 'vitest';
import { toWeatherChange } from '../utils/wornInWeather';

describe('toWeatherChange', () => {
  it.each([
    [['cold'], { warmth: 'warm', seasons: ['winter'] }],
    [['cold', 'mild'], { warmth: 'medium', seasons: ['spring', 'fall', 'winter'] }],
    [['hot', 'mild'], { warmth: 'lightweight', seasons: ['summer', 'spring', 'fall'] }],
    [['mild', 'cold', 'hot'], { warmth: 'lightweight', seasons: ['all-season'] }],
  ])('saves %o', (picked, change) => {
    expect(toWeatherChange(picked)).toEqual(change);
  });
});
