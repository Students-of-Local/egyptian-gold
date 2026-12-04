export class DurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DurationError";
  }
}

const UNITS: ReadonlyArray<readonly [string, number]> = [
  ["w", 604800000],
  ["d", 86400000],
  ["h", 3600000],
  ["m", 60000],
  ["s", 1000],
  ["ms", 1],
];

// "ms" is tried before "m" and "s" so that 30ms is thirty milliseconds.
const TERM = /^(\d+(?:\.\d+)?)(ms|w|d|h|m|s)/;

export function parseDuration(input: string): number {
  if (typeof input !== "string") {
    throw new TypeError("parseDuration expects a string");
  }
  const invalid = (): DurationError => new DurationError(`invalid duration: "${input}"`);
  let rest = input.replace(/^ +/, "").replace(/ +$/, "");
  if (rest === "") throw invalid();

  let total = 0;
  let lastRank = -1;
  while (rest !== "") {
    const match = TERM.exec(rest);
    if (!match) throw invalid();
    const rank = UNITS.findIndex(([unit]) => unit === match[2]);
    if (rank <= lastRank) throw invalid();
    lastRank = rank;
    total += Number(match[1]) * UNITS[rank][1];
    rest = rest.slice(match[0].length).replace(/^ +/, "");
  }

  const rounded = Math.round(total);
  if (rounded > Number.MAX_SAFE_INTEGER) {
    throw new DurationError("duration out of range");
  }
  return rounded;
}

export function formatDuration(ms: number): string {
  if (!Number.isSafeInteger(ms) || ms < 0) {
    throw new RangeError("ms must be a non-negative safe integer");
  }
  if (ms === 0) return "0ms";
  let rest = ms;
  let out = "";
  for (const [unit, size] of UNITS) {
    const remainder = rest % size;
    const count = (rest - remainder) / size;
    if (count > 0) out += `${count}${unit}`;
    rest = remainder;
  }
  return out;
}
