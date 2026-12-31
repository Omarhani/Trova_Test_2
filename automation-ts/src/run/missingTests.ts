import type { SuiteBlock, SuitePlan, SuiteTest } from './suitePlan';
import { withoutTags } from './testTitle';

/** one test the run found: its block, the spec file it is listed under and its names (title, then with each group before it) */
export interface FoundTest {
  block: string;
  spec: string;
  names: string[];
}

/** a test the suite names that the run did not find */
export interface NotFound {
  block: string;
  test: SuiteTest;
}

/** the line of the tests that are in no file of this code version */
export const MISSING_LINE = 'Not in this code version: ';
/** the line of the tests that are written in their file, yet the test tool did not give them */
export const NOT_STARTED_LINE = 'Could not be started: ';

/** a found test from its title path ("", block, spec file, groups ..., title) */
export function foundTest(titlePath: string[]): FoundTest {
  const [, block, spec, ...names] = titlePath;
  const whole = names.map((_, i) => names.slice(i).join(' '));
  return { block, spec: slashes(spec), names: [...new Set([...whole, ...whole.map(withoutTags)])] };
}

/** the suite's tests the run did not find: its own spec file and its whole name */
export function notFound(plan: SuitePlan, found: FoundTest[]): NotFound[] {
  return plan.blocks.flatMap((block) => {
    const mine = found.filter((f) => f.block === block.name);
    return named(block).filter((t) => !mine.some((f) => runs(t, f))).map((test) => ({ block: block.name, test }));
  });
}

/** the block's tests the run looks for: with named tests, a whole spec in the same block is not picked; a whole pattern is never judged */
function named(block: SuiteBlock): SuiteTest[] {
  const byName = block.tests.filter((t) => t.method);
  return byName.length ? byName : block.tests.filter((t) => !pattern(t.spec));
}

function runs(t: SuiteTest, f: FoundTest): boolean {
  const here = pattern(t.spec) || `/${f.spec}`.toLowerCase().endsWith(`/${slashes(t.spec)}`.toLowerCase());
  return here && (!t.method || f.names.includes(t.method));
}

function pattern(spec: string): boolean {
  return /[*?[{]/.test(spec);
}

/** the lines that name every missing block: in no file, or written there and not given by the test tool */
export function missingLines(missing: NotFound[], text: (spec: string) => string | null): string[] {
  const written = ({ test }: NotFound): boolean => pattern(test.spec) || !!text(slashes(test.spec))?.includes(test.method);
  return [line(MISSING_LINE, missing.filter((m) => !written(m))), line(NOT_STARTED_LINE, missing.filter(written))].filter(Boolean);
}

function line(words: string, missing: NotFound[]): string {
  return missing.length ? words + JSON.stringify([...new Set(missing.map((m) => m.block))]) : '';
}

function slashes(p: string): string {
  return p.split('\\').join('/').replace(/^\.?\//, '');
}
