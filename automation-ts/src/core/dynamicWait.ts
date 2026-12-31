/**
 * The one dynamic wait of the starter - web, phone, hybrid and written tests alike (no test library in it): wait on the
 * condition itself, look again at a short interval, a passing error is "not yet", and never longer than its limit.
 * Never a fixed sleep: `await waitFor(() => page.url().includes('/home'), { maxMs: 10_000 })`.
 */
export interface WaitLimits {
  /** the longest wait */
  maxMs: number;
  /** how often to look again */
  everyMs?: number;
  /** an error that is no passing one (the phone is gone): the wait ends with it at once */
  stopOn?: (error: unknown) => boolean;
  /** a look still failing when the limit is over fails the wait with that error, instead of giving undefined */
  lastingErrorFails?: boolean;
  /** hang guard: a look started before the limit always finishes, unless it hangs this long (default 5 s) */
  lookMaxMs?: number;
}

export const LOOK_EVERY_MS = 150;
export const LOOK_ANSWER_MS = 5_000;

/** one read or action that may never answer: its answer, or `fallback` after maxMs (a failed one gives the fallback too) */
export function answerWithin<T>(work: Promise<T>, maxMs: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<T>((ok) => { timer = setTimeout(() => ok(fallback), maxMs); });
  return Promise.race([work.catch(() => fallback), late]).finally(() => clearTimeout(timer));
}

type Seen<T> = T | undefined | null | false | '';

/** nothing seen yet: undefined, null, false or an empty text (0 is a value) */
const nothing = (v: unknown): boolean => v === undefined || v === null || v === false || v === '';

/** looks until `look` gives a value (not undefined, null, false or ""); undefined once maxMs is over */
export async function waitFor<T>(look: () => Seen<T> | Promise<Seen<T>>, limits: WaitLimits): Promise<T | undefined> {
  const every = limits.everyMs ?? LOOK_EVERY_MS;
  let failed: { error: unknown } | undefined;
  const once = (): Promise<Seen<T>> => Promise.resolve().then(look).then((v) => { failed = undefined; return v; },
    (error: unknown) => { failed = { error }; return undefined; });
  for (const until = Date.now() + limits.maxMs; ;) {
    // the limit never cuts a look short (a slow read is no "not seen"); only a hanging one is cut
    const seen = await answerWithin(once(), Math.max(until - Date.now(), limits.lookMaxMs ?? LOOK_ANSWER_MS), undefined);
    if (failed && limits.stopOn?.(failed.error)) throw failed.error;
    if (!nothing(seen)) return seen as T;
    if (Date.now() + every > until) {
      if (failed && limits.lastingErrorFails) throw failed.error;
      return undefined;
    }
    await new Promise((r) => setTimeout(r, every));
  }
}

/** waitFor that fails fast at its limit in Expected / Actual words: the lasting error, else `actual()` (what is there) */
export async function mustSee<T>(look: () => Seen<T> | Promise<Seen<T>>, limits: WaitLimits, expected: string,
                                 actual: () => string | Promise<string> = () => `not seen within ${limits.maxMs / 1000} s`): Promise<T> {
  let lasting: unknown;
  const seen = await waitFor(look, { ...limits, lastingErrorFails: true }).catch((e: unknown) => {
    if (limits.stopOn?.(e)) throw e;
    lasting = e;
    return undefined;
  });
  if (seen !== undefined) return seen;
  const why = lasting instanceof Error ? lasting.message : lasting !== undefined ? String(lasting) : await actual();
  throw new Error(`Expected: ${expected}. Actual: ${why}`);
}
