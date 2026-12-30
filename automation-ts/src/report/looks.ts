import { testTitle } from '../run/aiHelp/stuckAt';
import { currentStep } from './stepNumbers';

/** how many elements a read of the screen found, and how many of them a person can see */
export interface Matches { found: number; shown: number }

const KEPT = 20;
let checks = 0;
let looks: { test: string; step: number; value: unknown; matches: Matches }[] = [];

/** a check line is said: it takes a number too, and is no step the test did */
export function checkSaid(): void {
  checks++;
}

/** how many steps the test did so far (check lines left out) */
const stepsDone = (): number => currentStep() - checks;

/** the value a read of the screen gives, kept with what it found: a failed check on that value says both */
export function looked<T>(value: T, matches: Matches): T {
  looks = [...looks, { test: testTitle(), step: stepsDone(), value, matches }].slice(-KEPT);
  return value;
}

/** the value a read gives when its element is not on the screen at all */
export const lookedForNothing = <T>(value: T): T => looked(value, { found: 0, shown: 0 });

/** the screen reads so far say nothing of what comes now: the test asked elsewhere (an API call) */
export function endLooks(): void {
  looks = [];
}

/** what the newest read of this test that gave this value found, when no step was done since; undefined = the value came from elsewhere */
export function matchesOf(value: unknown): Matches | undefined {
  const own = looks.filter((l) => l.test === testTitle() && Object.is(l.value, value)).at(-1);
  return own && own.step === stepsDone() ? own.matches : undefined;
}

export const matchWords = (m: Matches): string => `${m.found} found on the page, ${m.shown} can be seen`;
