/**
 * Small, hand-written retry/backoff helper — no external retry library
 * (tech-stack-decisions.md: dependency surface kept minimal for a
 * workshop-scope tool).
 *
 * Constants fixed by `reliability-requirements.md`:
 *   base delay 500ms, 2x multiplier, cap 8s, 4 total attempts
 *   (1 initial + 3 retries). The cap is never actually reached at this
 *   retry count (500ms, 1s, 2s) — it is a forward-looking bound only.
 */

export const RETRY_BASE_DELAY_MS = 500;
export const RETRY_MULTIPLIER = 2;
export const RETRY_CAP_MS = 8_000;
export const RETRY_TOTAL_ATTEMPTS = 4;

export type RetryClassification = 'retry' | 'fail-fast';

export type RetryAttemptEvent = {
  attempt: number;
  waitMs: number;
};

/** Computes the backoff delay before the given retry attempt (1-indexed retry number). */
export function backoffDelayMs(retryNumber: number): number {
  const delay = RETRY_BASE_DELAY_MS * RETRY_MULTIPLIER ** (retryNumber - 1);
  return Math.min(delay, RETRY_CAP_MS);
}

export type RetryOutcome<T, TFailFastError> =
  | { kind: 'success'; value: T }
  | { kind: 'fail-fast'; error: TFailFastError }
  | { kind: 'exhausted'; error: TFailFastError };

/**
 * Runs `attempt()` up to `RETRY_TOTAL_ATTEMPTS` times total. `classify`
 * inspects a failure to decide whether it's retryable (429/transient) or
 * fail-fast (401/403/404, BR2) — fail-fast failures never wait and never
 * retry. `onRetry` is invoked (e.g. for `--verbose`/`--debug` diagnostic
 * output) before each wait, never receiving the token or any raw
 * response body.
 */
export async function withRetry<T, TFailFastError>(
  attempt: () => Promise<{ ok: true; value: T } | { ok: false; error: TFailFastError }>,
  classify: (error: TFailFastError) => RetryClassification,
  onRetry?: (event: RetryAttemptEvent) => void,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<RetryOutcome<T, TFailFastError>> {
  let lastError: TFailFastError | undefined;
  for (let attemptNumber = 1; attemptNumber <= RETRY_TOTAL_ATTEMPTS; attemptNumber++) {
    const result = await attempt();
    if (result.ok) return { kind: 'success', value: result.value };
    lastError = result.error;
    if (classify(result.error) === 'fail-fast') {
      return { kind: 'fail-fast', error: result.error };
    }
    const isLastAttempt = attemptNumber === RETRY_TOTAL_ATTEMPTS;
    if (isLastAttempt) break;
    const waitMs = backoffDelayMs(attemptNumber);
    onRetry?.({ attempt: attemptNumber, waitMs });
    await sleep(waitMs);
  }
  return { kind: 'exhausted', error: lastError as TFailFastError };
}
