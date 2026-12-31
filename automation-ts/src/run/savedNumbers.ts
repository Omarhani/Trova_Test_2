import { test } from '@playwright/test';
import { checkCall } from '../report/checks';
import { RunRecords, runRecords } from './runRecords';

const LIST_MS = 12_000, EVERY_MS = 400;
function plain(name: string): string {
  return name.replace(/[_.-]+/g, ' ').trim();
}

/**
 * A number the app gives a new record, for the cases after it: "the new record shows its number; save it as <order_number>".
 * before: the numbers the list shows before the step that makes the record. save: the one that was not there before, waited
 * for; none or more than one new = the test fails, nothing is guessed. of: the number, in any later case of the same suite;
 * two tests that save one name = none of them, so a second record has a name of its own (order_2_number).
 */
export class SavedNumbers {
  constructor(private readonly records: RunRecords, private readonly limitMs = LIST_MS,
    private readonly check: (wrong: { expected: string; actual: string } | undefined) => void = (wrong) => checkCall('The new record shows its number', wrong, {}),
    private readonly who: () => string = () => `${test.info().project.name} › ${test.info().title}`,
    private readonly suite: () => string = () => process.env.TROVA_SUITE_NAME?.trim() ?? '') {}

  async before(name: string, read: () => Promise<string[]>): Promise<string[]> {
    this.keep(name, ''); // asked for and not there yet: never an older number
    return read();
  }

  async save(name: string, before: string[], read: () => Promise<string[]>): Promise<void> {
    const old = new Set(before.map((n) => n.trim()));
    let fresh: string[] = [];
    for (const end = Date.now() + this.limitMs; ;) {
      fresh = [...new Set((await read()).map((n) => n.trim()))].filter((n) => /\p{N}/u.test(n) && !old.has(n));
      if (fresh.length > 0 || Date.now() >= end) break;
      await new Promise((ok) => setTimeout(ok, EVERY_MS));
    }
    if (fresh.length === 1) this.keep(name, fresh[0]);
    this.check(fresh.length === 1 ? undefined : { expected: 'the new record shows its number',
      actual: fresh.length === 0 ? 'no new record with a number shows' : `${fresh.length} new records show, so it is not known which one this test made` });
  }

  keep(name: string, value: string): void {
    const key = this.key(name), who = this.who();
    for (const old of this.records.newestFirst(key)) if ((JSON.parse(old) as [string, string])[0] === who) this.records.forget(key, old); // a test tried again
    this.records.keep(key, JSON.stringify([who, value]));
  }

  private kept(name: string): [string, string][] {
    return this.records.newestFirst(this.key(name)).map((k) => JSON.parse(k) as [string, string]);
  }

  find(name: string): string | undefined {
    const all = this.kept(name);
    return all.length === 1 && all[0][1] !== '' ? all[0][1] : undefined;
  }

  of(name: string): string {
    const value = this.find(name);
    const makers = this.kept(name).map(([who]) => who);
    if (makers.length > 1) throw new Error(`The ${plain(name)} is not certain: ${makers.reverse().join(' and ')} each save one under this name - give the second record a name of its own`);
    if (value === undefined) throw new Error(`The ${plain(name)} is not there: no earlier case of this run saved it`);
    return value;
  }

  private key(name: string): string {
    return `saved|${this.suite()}|${name.toLowerCase()}`;
  }
}

export const savedNumbers = new SavedNumbers(runRecords);

const NUMBER = new Set(['number', 'no', 'num', 'code', 'reference', 'ref']);
const words = (name: string): string[] => name.replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase().split(' ');

/** the number an app's answer gives the record it made: the field of that name, else its own number, else its id; a list or two values = none */
export function numberInAnswer(name: string, text: string): string | undefined {
  const all: [string[], string][] = [];
  const into = (o: unknown): void => {
    if (o === null || typeof o !== 'object' || Array.isArray(o)) return;
    for (const [k, v] of Object.entries(o)) {
      if (v !== null && typeof v === 'object') into(v);
      else if (v !== null && !['', '0'].includes(String(v).trim())) all.push([words(k), String(v).trim()]);
    }
  };
  try { into(JSON.parse(text)); } catch { return undefined; }
  const asked = words(name), thing = asked.filter((w) => !NUMBER.has(w) && w !== 'id');
  const rest = (k: string[]): boolean => k.slice(0, -1).every((w) => thing.includes(w));
  for (const way of [(k: string[]) => k.join(' ') === asked.join(' '), (k: string[]) => NUMBER.has(k[k.length - 1]) && rest(k), (k: string[]) => k[k.length - 1] === 'id' && rest(k)]) {
    const found = new Set(all.filter(([k]) => way(k)).map(([, v]) => v));
    if (found.size > 0) return found.size === 1 ? [...found][0] : undefined;
  }
  return undefined;
}
