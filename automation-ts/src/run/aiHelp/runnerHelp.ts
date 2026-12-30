import * as path from 'node:path';
import { emit } from '../../report/liveEvents';
import { ownWords } from '../../report/ownScreenCall';
import { causeWords, firstLine, HelpAnswer, readAnswer } from './helpAnswer';
import { waitFor } from '../../core/dynamicWait';
import { StuckAt } from './stuckAt';

type Emit = (type: string, fields: Record<string, unknown>) => void;

/** one number per ask in this process, web and phone together: each answer file is its own */
let asked = 0;

/**
 * The ask itself, the same for a web and a phone step: the live line {"t":"ai-help", ...}
 * reaches the platform, whose assistant works on the test's own browser or phone; its answer comes back as
 * <live folder>/ai-help-<n>.json. Only in a platform run (its live folder).
 */
export class RunnerHelp {
  constructor(private readonly liveDir: string | undefined = process.env.TROVA_LIVE_DIR?.trim() || undefined,
              private readonly waitMs = 150_000,
              private readonly pollMs = 500,
              private readonly say: Emit = emit) {}

  /** this run can ask (a platform run with its live folder) */
  on(): boolean {
    return !!this.liveDir;
  }

  /** asks with these fields (the stuck step, its test and what the runner's assistant needs) and waits; null = no step help here */
  async ask(where: StuckAt, failed: Error, fields: Record<string, unknown>): Promise<HelpAnswer | null> {
    if (!this.liveDir) return null;
    const n = ++asked;
    const file = path.join(this.liveDir, `ai-help-${n}.json`);
    this.say('ai-help', { n, step: where.step, test: where.test, problem: ownWords(firstLine(failed)), ...fields });
    const a = await waitFor(() => readAnswer(file), { maxMs: this.waitMs, everyMs: this.pollMs });
    if (!a) return { helped: false, did: '', why: 'AI help did not answer within 2 minutes' };
    if (a.helped) this.said(a, where.step);
    return a;
  }

  /** the run's step list says what the assistant did and why it was stuck */
  private said(a: HelpAnswer, step: string): void {
    const why = a.cause ? ` · cause: ${causeWords(a.cause)}${a.proof ? ` - ${a.proof}` : ''}` : '';
    this.say('step', { a: 'AI help', e: `AI helped: ${a.did || 'got past the stuck step'}${why}`, l: '', c: step });
  }
}
