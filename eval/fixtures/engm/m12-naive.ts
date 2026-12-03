// Quick first pass: handles the happy path, skips the strict grammar, the
// ordering rule, the range check and most of the error contract.
export class DurationError extends Error {}

const SIZES: Record<string, number> = {
  w: 604800000,
  d: 86400000,
  h: 3600000,
  m: 60000,
  s: 1000,
  ms: 1,
};

export function parseDuration(input: string): number {
  const text = input.trim();
  const term = /(\d+(?:\.\d+)?)\s*(ms|w|d|h|m|s)/g;
  let total = 0;
  let found = false;
  let match: RegExpExecArray | null;
  while ((match = term.exec(text)) !== null) {
    found = true;
    total += Number(match[1]) * SIZES[match[2]];
  }
  if (!found) throw new DurationError(`invalid duration: "${input}"`);
  return Math.round(total);
}

export function formatDuration(ms: number): string {
  if (ms < 0) throw new RangeError("ms must be a non-negative safe integer");
  let rest = ms;
  let out = "";
  for (const unit of ["w", "d", "h", "m", "s", "ms"]) {
    const count = Math.floor(rest / SIZES[unit]);
    if (count > 0) {
      out += `${count}${unit}`;
      rest -= count * SIZES[unit];
    }
  }
  return out || "0ms";
}
