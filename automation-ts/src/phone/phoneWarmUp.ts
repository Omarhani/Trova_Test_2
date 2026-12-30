import type { KeptPhone } from './keptPhone';
import type { SuitePlan } from '../run/suitePlan';
import { namesSide } from '../run/sideLogin';
import { phoneBlock, SpecText, specText } from './phoneBlocks';

/** what the early opening stands on - the real phone in phoneWarmUpDeps, fakes in the unit tests */
export interface WarmDeps {
  /** what holds the phone now (another test session, a lock file); null = free */
  held: () => Promise<string | null>;
  freePort: () => Promise<number>;
  /** launch false: the session opens without starting the app */
  open: (filmPort: number, keepAppData: boolean, launch: boolean) => Promise<{ sessionId: string; capabilities: unknown }>;
  save: (kept: Pick<KeptPhone, 'sessionId' | 'filmPort' | 'capabilities' | 'fresh' | 'appStarted'>) => void;
  /** the "being opened" mark the blocks wait for */
  pending: (on: boolean) => void;
  say: (line: string) => void;
}

/**
 * the phone is opened early only when an earlier block runs first (a phone block first opens it itself,
 * with no extra reset), with the first phone block's own choice of keeping the app's data.
 */
export function warmUpPlan(plan: SuitePlan, read: SpecText = specText): { keepAppData: boolean } | undefined {
  if (/^\s*(off|no|false|0)\s*$/i.test(plan.params.openPhoneEarly ?? '')) return undefined; // the suite setting turns it off
  const first = plan.blocks.findIndex((b) => phoneBlock(b, read)); // a hybrid block too
  if (first <= 0) return undefined;
  const { params } = plan.blocks[first];
  return { keepAppData: params.keepAppData === 'true' && !namesSide('phone', params) }; // who used the phone before is not known
}

/**
 * The run's phone session opened while the earlier blocks run (spent ~8 s on it after the web
 * sign-in) and kept for the first phone block, which joins it with the app just started (fresh - no second reset). Never takes a
 * phone something else holds; never fails the run - a session that does not open leaves the block to open its own.
 */
export async function warmPhone(d: WarmDeps, keepAppData: boolean): Promise<void> {
  d.pending(true); // at once, before any wait: a block that starts now waits instead of opening a second session
  try {
    if (await d.held().catch(() => 'unknown')) return;
    const filmPort = await d.freePort();
    const started = Date.now();
    // a block that keeps the app's data starts the app itself: started now, it would show the last run's screen while
    // the earlier blocks still make records; with the data cleared nothing old can show, so it starts at once
    const launch = !keepAppData;
    const s = await d.open(filmPort, keepAppData, launch);
    d.save({ sessionId: s.sessionId, filmPort, capabilities: s.capabilities as Record<string, unknown>, fresh: true, appStarted: launch });
    d.say(`Opened the phone for this run while the earlier blocks ran (${((Date.now() - started) / 1000).toFixed(1)} s)`);
  } catch {
    // the first phone block opens its own session and says why if it cannot
  } finally {
    d.pending(false);
  }
}
