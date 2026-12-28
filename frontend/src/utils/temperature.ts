export type TemperatureUnit = '°F' | '°C';

/** Every 5 °F and every 2 °C, which are about as far apart as a change of clothes. */
const DEGREES: Record<TemperatureUnit, number[]> = {
  '°F': Array.from({ length: 30 }, (_, index) => -20 + index * 5),
  '°C': Array.from({ length: 42 }, (_, index) => -30 + index * 2),
};

const FEELS_LIKE = [
  { below: 10, word: 'bitterly cold' },
  { below: 35, word: 'freezing' },
  { below: 50, word: 'cold' },
  { below: 60, word: 'cool' },
  { below: 72, word: 'mild' },
  { below: 82, word: 'warm' },
  { below: 100, word: 'hot' },
  { below: Infinity, word: 'extremely hot' },
];

export const toFahrenheit = (degrees: number, unit: TemperatureUnit): number =>
  unit === '°F' ? degrees : degrees * 1.8 + 32;

export const formatDegrees = (fahrenheit: number, unit: TemperatureUnit): string =>
  `${Math.round(unit === '°F' ? fahrenheit : (fahrenheit - 32) / 1.8)}${unit}`;

export const temperatureChoices = (unit: TemperatureUnit) =>
  DEGREES[unit].map(degrees => {
    const feeling = FEELS_LIKE.find(({ below }) => toFahrenheit(degrees, unit) < below);
    return { degrees, label: `${degrees}${unit}, ${feeling?.word}` };
  });

/** What could fall from the sky. Around freezing it can be either. */
export function precipitationAt(degrees: number, unit: TemperatureUnit): string {
  const fahrenheit = toFahrenheit(degrees, unit);
  if (fahrenheit < 32) return 'snow';
  return fahrenheit <= 40 ? 'rain or snow' : 'rain';
}

/** The choice in the other unit that is closest to the same temperature. */
export function convertDegrees(degrees: number, from: TemperatureUnit, to: TemperatureUnit): number {
  const distance = (choice: number) => Math.abs(toFahrenheit(choice, to) - toFahrenheit(degrees, from));
  return DEGREES[to].reduce((closest, choice) => (distance(choice) < distance(closest) ? choice : closest));
}
