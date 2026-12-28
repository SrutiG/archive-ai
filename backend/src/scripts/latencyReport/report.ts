import { z } from 'zod';

const Timing = z.object({
  message: z.string(),
  ms: z.number(),
  status: z.number().optional(),
  /** Which AI feature made a request. */
  feature: z.string().optional(),
  /** Which web search ran. */
  name: z.string().optional(),
});
type Timing = z.infer<typeof Timing>;

const API_REQUEST = /^[A-Z]+ \/api\//;
const ID = /[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi;

/** Takes the server's log lines, and lists how long each kind of request took, slowest first. */
export function writeLatencyReport(lines: string[]): string {
  const timings = lines.flatMap(readTiming);
  const requests = timings.filter(({ message, status = 0 }) => API_REQUEST.test(message) && !wasRefused(status));
  return [
    '# How long the app takes',
    '"Typical" is the middle time: half were faster. "Slow" is the time that 19 in 20 stayed within.',
    '## Requests to the server',
    writeTable(requests, ({ message }) => message.replace(ID, ':id')),
    '## AI requests and web searches',
    writeTable(timings, ({ feature, name }) => feature ?? name),
  ].join('\n\n') + '\n';
}

/** Startup messages and stack traces are also in the log, and are not timings. */
function readTiming(line: string): Timing[] {
  try {
    return [Timing.parse(JSON.parse(line))];
  } catch {
    return [];
  }
}

/** Refused requests end early, which would make a feature look faster than it is. */
const wasRefused = (status: number): boolean => status >= 400 && status < 500;

function writeTable(timings: Timing[], kindOf: (timing: Timing) => string | undefined): string {
  const timesByKind = new Map<string, number[]>();
  for (const timing of timings) {
    const kind = kindOf(timing);
    if (kind) timesByKind.set(kind, [...(timesByKind.get(kind) ?? []), timing.ms]);
  }
  if (timesByKind.size === 0) return 'None in this period.';

  const rows = [...timesByKind]
    .map(([kind, times]) => ({ kind, times: times.sort((a, b) => a - b) }))
    .sort((a, b) => timeWithin(b.times, 0.5) - timeWithin(a.times, 0.5))
    .map(({ kind, times }) => {
      const seconds = [0.5, 0.95, 1].map(share => (timeWithin(times, share) / 1000).toFixed(1));
      return `| ${[kind, times.length, ...seconds].join(' | ')} |`;
    });
  return ['| What | Count | Typical (seconds) | Slow | Slowest |', '| --- | --- | --- | --- | --- |', ...rows].join('\n');
}

/** The time that this share of the sorted times stayed within. */
const timeWithin = (sortedTimes: number[], share: number): number =>
  sortedTimes[Math.ceil(sortedTimes.length * share) - 1];
