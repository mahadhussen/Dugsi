// One voice at a time. Whoever starts to sound calls claimSound with its own
// way of stopping; whatever was sounding before is stopped first.

let holder: (() => void) | null = null;

export function claimSound(stop: () => void): void {
  if (holder && holder !== stop) holder();
  holder = stop;
}
