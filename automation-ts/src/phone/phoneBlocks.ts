import * as fs from 'node:fs';
import * as path from 'node:path';
import type { SuiteBlock, SuiteTest } from '../run/suitePlan';
import { isPhoneSpec } from './phoneFolders';

/** a spec's code by its path in the suite file; undefined when it cannot be read */
export type SpecText = (spec: string) => string | undefined;

/** the project's own spec files (the automation-ts folder) */
export const specText: SpecText = (spec) => {
  try {
    return fs.readFileSync(path.resolve(__dirname, '..', '..', spec), 'utf8');
  } catch {
    return undefined;
  }
};

const COMMENTS = /\/\*[\s\S]*?\*\/|\/\/[^\n]*/g;
const PHONE_BASE = /\b(?:hybridTest|phoneTest)\b/;
/** the phone in the test's own steps: async ({ page, phone }) - never an object handed to a call */
const PHONE_GIVEN = /\basync\s*\(\s*\{[^{}()]*\bphone\b[^{}()]*\}/;
/** where a test starts in a spec: test('name' / webTest("name" / phoneTest(`name` ... */
const TEST_CALL = /(?<![.\w])(?:test|webTest|phoneTest|hybridTest|apiTest)\s*\(\s*(['"`])([^'"`]+)\1/g;

/** a test that drives the phone: the hybrid or phone test base, or the phone given to its steps */
export function usesPhone(code: string): boolean {
  const c = code.replace(COMMENTS, '');
  return PHONE_BASE.test(c) || PHONE_GIVEN.test(c);
}

/** the code of one test of a spec, up to the next test; the whole spec for "" (every test); undefined when not there */
export function testCode(code: string, name: string): string | undefined {
  const c = code.replace(COMMENTS, '');
  if (!name) return c;
  const starts = [...c.matchAll(TEST_CALL)];
  const at = starts.findIndex((m) => m[2] === name);
  if (at < 0) return undefined;
  return c.slice(starts[at].index, starts[at + 1]?.index ?? c.length);
}

function testUsesPhone(t: SuiteTest, read: SpecText): boolean {
  const code = read(t.spec.replace(/\\/g, '/').replace(/^\.?\//, ''));
  const own = code === undefined ? undefined : testCode(code, t.method);
  return own !== undefined && usesPhone(own);
}

/**
 * A block that needs the phone - the phone group (Mob), a spec in the phone folders, or one of the block's own tests
 * that uses the phone (a hybrid test: browser + phone app). A "hybrid" copy of a web suite that only adds API set-up
 * never does, and neither does a web test that sits next to a phone test in the same spec.
 */
export function phoneBlock(block: SuiteBlock, read: SpecText = specText): boolean {
  if (block.groups.some((g) => /^mob/i.test(g))) return true;
  if (block.tests.some((t) => isPhoneSpec(t.spec))) return true;
  return block.tests.some((t) => testUsesPhone(t, read));
}
