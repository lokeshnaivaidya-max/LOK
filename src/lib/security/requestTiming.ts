/** Countdown against a real deadline, even after the browser suspends timers. */
export function secondsUntil(deadlineMs: number, nowMs = Date.now()): number {
  return Number.isFinite(deadlineMs) ? Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000)) : 0;
}

export function retryAfterSeconds(value: unknown): number | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : undefined;
}
