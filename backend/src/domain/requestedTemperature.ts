/** The outfit form writes "Temperature: 45°F", with "at home" after it when the weather service filled it in. */
const IN_PLAN = /Temperature: (-?\d+)°([FC])( at home)?/;

/** In °F, from the words that the outfit form writes. */
export function readFahrenheit(prompt = ''): number | undefined {
  const [, degrees, unit] = IN_PLAN.exec(prompt) ?? [];
  if (!degrees) return undefined;
  return unit === 'C' ? (Number(degrees) * 9) / 5 + 32 : Number(degrees);
}

/** The temperature that the person picked. The one at home does not count, because their plan may be somewhere else. */
export function readPickedFahrenheit(prompt = ''): number | undefined {
  const [, , , atHome] = IN_PLAN.exec(prompt) ?? [];
  return atHome ? undefined : readFahrenheit(prompt);
}
