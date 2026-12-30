import * as fs from 'node:fs';
import * as path from 'node:path';
import type { FullConfig, Reporter, Suite, TestCase, TestResult } from '@playwright/test/reporter';
import { foundTest, missingLines, notFound } from '../run/missingTests';
import { blockBook, BlockBook } from '../run/blockNeeds';
import { retryBook } from '../run/retryBook';
import { newBrowserNext } from '../run/chainTries';
import { hiddenValues } from '../run/hiddenValues';
import { parseSuite } from '../run/suitePlan';
import { startNewBrowser } from '../web/sharedBrowser';
import { CaseTries, TryDecisions } from './caseTries';
import { loginSecrets, maskErrorContexts } from './errorContextMask';
import { sayFailureFacts } from './failureFacts';
import { liveLine, testType } from './liveEvents';
import { ownWords } from './ownScreenCall';
import { planBlocks } from './runPlan';
import { trapBlock } from './trapBlock';

/** what the reporter is given: where a second try's decision goes, where its lines go (tests give fakes) */
export interface LiveReporterOptions {
  decisions?: TryDecisions;
  print?: (line: string) => void;
  /** where each block's ends go for the blocks that need it */
  blocks?: Pick<BlockBook, 'began' | 'ended'>;
}

/** Playwright's own list of test.only marks (its forbidOnly reads it); not in its types */
type OnlyItems = Suite & { _getOnlyItems?: () => unknown[] };

/**
 * Playwright reporter that speaks the platform's live feed: "run" when the suite starts, "test" / "end" per test with its
 * <test> block (the Playwright project). The tests' own lines (steps, checks,
 * one row per case - a set-up problem's second try is told on the same
 * row (CaseTries), a wrong result is FAILED at once and never tried again; BLOCKED says why the case could not run.
 */
export default class LiveReporter implements Reporter {
  private n = 0;
  private readonly tries: CaseTries;
  private readonly print: (line: string) => void;
  private readonly blocks: Pick<BlockBook, 'began' | 'ended'>;

  constructor(options: LiveReporterOptions = {}) {
    this.tries = new CaseTries(options.decisions ?? retryBook);
    this.print = options.print ?? ((line) => process.stdout.write(`${line}\n`));
    this.blocks = options.blocks ?? blockBook;
  }

  /**
   * Before the first test: a test the suite names that the run did not find stops the run with its reason - the tests that
   * were found never stand for the whole suite.
   */
  async preprocess({ config, suite }: { config: FullConfig; suite: Suite }): Promise<void> {
    const file = process.env.TROVA_SUITE_FILE?.trim();
    if (!file) return;
    if ((suite as OnlyItems)._getOnlyItems?.().length) return; // a left-over test.only picks the tests, as always
    const missing = notFound(parseSuite(fs.readFileSync(file, 'utf8')), suite.allTests().map((t) => foundTest(t.titlePath())));
    if (!missing.length) return;
    const folder = config.configFile ? path.dirname(config.configFile) : config.rootDir;
    missingLines(missing, (spec) => textOf(path.join(folder, spec))).forEach(this.print);
    throw new Error('The run stopped before its first test: not every test of the suite was found');
  }

  onBegin(config: FullConfig, suite: Suite): void {
    this.emit('run', { suite: process.env.TROVA_SUITE_NAME ?? 'TS suite', env: process.env.TROVA_ENV ?? '',
                       browser: process.env.TROVA_BROWSER ?? '', tests: suite.allTests().length, workers: config.workers,
                       blocks: planBlocks(suite.allTests()) });
  }

  onTestBegin(test: TestCase, result: TestResult): void {
    this.blocks.began(test.parent.project()?.name ?? '', test.id); // a block that needs this one waits for its end
    if (!this.tries.begins(test.id, result.retry)) return;
    const block = test.parent.project()?.name ?? '';
    const meta = test.parent.project()?.metadata as { groups?: string[]; params?: Record<string, string> } | undefined;
    if (newBrowserNext(meta?.params)) startNewBrowser();
    const trap = trapBlock(meta?.params) ? { trap: true } : {}; // a trap is never looked at, helped or treated
    this.emit('test', { n: ++this.n, name: test.title, block, type: testType(meta?.groups ?? []), ...trap });
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    hiddenValues.clean(result); // first: all below and the result file read it
    const skip = test.annotations.find((a) => a.type === 'skip')?.description
      ?? result.annotations.find((a) => a.type === 'skip')?.description;
    forgetLiveLines(result); // the result file of this computer keeps what a test printed, never the screen's own lines
    maskErrorContexts(result.attachments, () => [...loginSecrets(), ...hiddenValues.texts()]); // no typed password left in the page snapshot on this computer
    const out = this.tries.ends(test.id, {
      status: result.status, errors: result.errors.map((e) => e.message ?? e.value ?? ''), skipReason: skip,
      annotations: [...test.annotations, ...result.annotations], retry: result.retry, retries: test.retries,
    });
    if (!out.end && !out.note) return; // the kept first try: its second process only stepped aside
    sayFailureFacts(test.title, result, this.print); // into the run's console
    if (out.note) this.emit('note', { text: ownWords(out.note) });
    if (!out.end) return;
    this.emit('end', { status: out.end.status, msg: ownWords(out.end.msg), ms: result.duration, retry: result.retry });
    this.blocks.ended(test.parent.project()?.name ?? '', test.id, out.end.status); // a block that needs this one reads it
  }

  onStdOut(chunk: string | Buffer): void {
    process.stdout.write(hiddenValues.hideLines(chunk));
  }

  onStdErr(chunk: string | Buffer): void {
    process.stderr.write(hiddenValues.hideLines(chunk));
  }

  printsToStdio(): boolean {
    return true;
  }

  private emit(type: string, fields: Record<string, unknown>): void {
    this.print(liveLine({ t: type, ...fields }));
  }
}

/** the live lines were said already; the other reporters keep only the test's own words */
function forgetLiveLines(result: TestResult): void {
  const said = result.stdout ?? [];
  said.forEach((chunk, i) => { said[i] = String(chunk).replace(/^.*@@live .*(?:\r?\n|$)/gm, ''); });
}

function textOf(file: string): string | null {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
}
