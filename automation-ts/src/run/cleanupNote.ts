/**
 * The run page shows a case's clean-up time apart from its own steps: the first step after the case's own steps ended
 * (its clean-up's first action) is told by one plain "Clean-up" line just before it. A case whose steps end with
 * nothing after them writes no line. One state per test process: the case's start resets it.
 */
export const CLEANUP_NOTE = "Clean-up: the test's own steps are done, its clean-up starts";

let phase: 'steps' | 'after' | 'said' = 'steps';

export const cleanupNote = {
  /** a case starts (or ended): its own steps come first */
  begin(): void { phase = 'steps'; },
  /** the case's own steps ended: what acts from now on is its clean-up */
  stepsEnded(): void { if (phase === 'steps') phase = 'after'; },
  /** the line to write before this event: only before the first step after the case's own steps, once */
  before(type: string): string | null {
    if (type !== 'step' || phase !== 'after') return null;
    phase = 'said';
    return CLEANUP_NOTE;
  },
};
