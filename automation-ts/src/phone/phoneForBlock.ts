import { KeptPhone } from './keptPhone';
import { Phone } from './phoneSession';
import type { TestOutcome } from './phoneKeepsApp';

/** what a phone block needs to get its session - given by blockPhoneDeps, faked in the unit tests */
export interface BlockPhoneDeps {
  /** the run's kept session, if any */
  kept(): KeptPhone | undefined;
  attach(kept: KeptPhone): Promise<Phone>;
  open(filmPort: number, keepAppData: boolean): Promise<Phone>;
  freePort(): Promise<number>;
  /** the session kept for the next blocks, with the login this block runs as */
  save(phone: Phone, filmPort: number): void;
  forget(): void;
  /** the app as a new session would start it: data cleared, or (keepAppData) only closed and opened again */
  reset(phone: Phone, keepAppData: boolean): Promise<void>;
  /** starts the app the early session left closed (its data kept) */
  launch(phone: Phone): Promise<void>;
  /** the session kept with no user: the next block starts with a clean app */
  keepNoUser(phone: Phone, filmPort: number): void;
  /** the session ended; never fails */
  end(phone: Phone): Promise<void>;
}

export interface BlockPhone {
  phone: Phone;
  filmPort: number;
}

/**
 * The phone session of a block: the run's kept one with the app reset as a new session starts it (a new session took
 * 9-20 s on the realme 7, the reset 1-4 s); none kept, or the kept one gone = a new session, kept for the next blocks.
 */
export async function phoneForBlock(keepAppData: boolean, deps: BlockPhoneDeps): Promise<BlockPhone> {
  const kept = deps.kept();
  if (kept) {
    const phone = await deps.attach(kept);
    try {
      // opened early with the first phone block's own choice, the app was just started as a new session starts it -
      // nothing older to see, no second start (~20 s); every later block starts it again (keeping its data or not)
      if (!kept.fresh) await deps.reset(phone, keepAppData);
      else if (kept.appStarted === false) await deps.launch(phone); // once, now that the earlier blocks are done
      deps.save(phone, kept.filmPort); // the fresh mark goes, and the login this block runs as is kept with the session
      return { phone, filmPort: kept.filmPort };
    } catch {
      await deps.end(phone);
      deps.forget();
    }
  }
  const filmPort = await deps.freePort();
  const phone = await deps.open(filmPort, keepAppData);
  deps.save(phone, filmPort);
  return { phone, filmPort };
}

/**
 * after a test: a passed one leaves the session to the next; a skipped one leaves it with no user (its sign-in is not
 * trusted); a failed one ends it so the next starts clean
 */
export async function afterBlock(phone: Phone, outcome: TestOutcome, filmPort: number,
  deps: Pick<BlockPhoneDeps, 'end' | 'forget' | 'keepNoUser'>): Promise<void> {
  if (outcome === 'passed') return;
  if (outcome === 'skipped') return deps.keepNoUser(phone, filmPort);
  await deps.end(phone);
  deps.forget();
}

export interface RunEndDeps {
  kept(): KeptPhone | undefined;
  endKept(kept: KeptPhone): Promise<void>;
  forget(): void;
}

/** the run's end: its kept session closed (the phone free for the next user) and forgotten */
export async function endKeptPhone(deps: RunEndDeps): Promise<void> {
  const kept = deps.kept();
  if (!kept) return;
  try {
    await deps.endKept(kept);
  } catch {
    // already gone (Appium stopped or the session timed out): nothing left to close
  }
  deps.forget();
}
