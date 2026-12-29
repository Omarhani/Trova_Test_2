import type { TestResult } from '@playwright/test/reporter';
import { fresh } from './runStamp';

/** what the suite file says in place of a value the platform keeps hidden: only its name */
const MARKER = /^\$\{hidden:([\p{L}\p{N}_.-]+)\}$/u;
const LIVE_LINE = '@@live ';
const MASK = '***';
/** a shorter one ("123") is only hidden where it stands alone, never inside a longer word or number */
const LONG_ENOUGH = 6;

type Ask = (address: string) => Promise<Record<string, string>>;

async function askPlatform(address: string): Promise<Record<string, string>> {
  const answer = await fetch(address, { signal: AbortSignal.timeout(10_000) });
  if (!answer.ok) throw new Error(`answer ${answer.status}`);
  return await answer.json() as Record<string, string>;
}

/** ${env:X}, ${baseUrl}/login: a value that starts with a whole ${name} is not read, the default counts; ${5 off is a typed value. Here, as a project may keep an older blockParams.ts */
export const notRead = (value: string): boolean => /^\$\{[^{}]*\}/.test(value);

/** the ways a value shows up in a text: as it is, in an address, in JSON, in a page, and a card number with or without its gaps */
function forms(value: string): string[] {
  const v = value.trim();
  const out = [value, v, encodeURIComponent(v), JSON.stringify(v).slice(1, -1), v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')];
  const digits = v.replace(/[ -]/g, '');
  if (/^\d{8,}$/.test(digits)) for (const gap of ['', ' ', '-']) out.push((digits.match(/.{1,4}/g) as string[]).join(gap));
  return out.filter((f) => f.length > 1);
}

function pattern(form: string): string {
  const exact = form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return form.length < LONG_ENOUGH ? `(?<![\\p{L}\\p{N}])${exact}(?![\\p{L}\\p{N}])` : exact;
}

/**
 * The values of this run that the platform keeps hidden. The runner gives them once per process, on an address of this
 * computer that only this run knows; they stay in memory: never a file, a step, a log line or a report.
 */
export class HiddenValues {
  private values: Record<string, string> = {};
  private readonly known = new Set<string>();
  private asked: Promise<void> | undefined;
  private all: RegExp | undefined;

  constructor(private readonly address: () => string | undefined = () => process.env.TROVA_HIDDEN_VALUES?.trim() || undefined,
              private readonly ask: Ask = askPlatform) {}

  /** asked once; a run without hidden values has no address and asks nothing */
  load(): Promise<void> {
    return this.asked ??= this.read();
  }

  private async read(): Promise<void> {
    const address = this.address();
    if (!address) return;
    try {
      this.values = await this.ask(address);
    } catch {
      return; // the test that needs one says so
    }
    for (const v of Object.values(this.values)) for (const w of [v, fresh(v)]) this.remember(w);
  }

  private remember(value: string): void {
    if (this.known.has(value)) return;
    this.known.add(value);
    const texts = [...new Set([...this.known].flatMap(forms))].sort((a, b) => b.length - a.length);
    this.all = texts.length ? new RegExp(texts.map(pattern).join('|'), 'gu') : undefined;
  }

  /** the value a parameter stands for: itself, or the hidden one; without one the test stops here, never with an empty value */
  open(name: string, value: string): string {
    const key = MARKER.exec(value)?.[1];
    if (key === undefined) return value;
    const found = this.values[key];
    if (found !== undefined) return found;
    if (!this.address()) throw new Error(`This test needs ${name}, which is hidden in Trova. Start the test from Trova.`);
    throw new Error(this.notGiven(name));
  }

  private notGiven(name: string): string {
    return `${name} is hidden in Trova and this run did not get it. Look in Trova > Test data > Data whether it has a value on ${process.env.TROVA_ENV || 'this environment'}, then run again.`;
  }

  /** in a run of the platform: why this test cannot start, when one of its hidden values did not come */
  missing(params: Record<string, string>): string | undefined {
    if (!this.address()) return undefined; // started outside: the step that needs it says so
    const name = Object.keys(params).find((n) => { const key = MARKER.exec(params[n])?.[1]; return key !== undefined && this.values[key] === undefined; });
    return name === undefined ? undefined : this.notGiven(name);
  }

  /** a value as the test uses it, its {run} filled */
  used(value: string): string {
    if (this.asked && value) this.remember(value);
    return value;
  }

  static marks(value: string | undefined): boolean {
    return value !== undefined && MARKER.test(value);
  }

  /** what is typed is a hidden value */
  has(value: string): boolean {
    return value !== '' && this.known.has(value);
  }

  texts(): string[] {
    return [...this.known].flatMap(forms);
  }

  hide(text: string): string {
    return this.all ? text.replace(this.all, MASK) : text;
  }

  /** the same for every text inside */
  hideIn<T>(value: T): T {
    if (!this.all) return value;
    if (typeof value === 'string') return this.hide(value) as T;
    if (Array.isArray(value)) return value.map((v) => this.hideIn(v)) as T;
    if (value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype)
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, this.hideIn(v)])) as T;
    return value;
  }

  /** what a test printed itself, also in front of a live line; the live line itself was made without them */
  hideLines(chunk: string | Buffer): string | Buffer {
    if (!this.all) return chunk;
    return String(chunk).split('\n').map((line) => {
      const live = line.indexOf(LIVE_LINE);
      return live < 0 ? this.hide(line) : this.hide(line.slice(0, live)) + line.slice(live);
    }).join('\n');
  }

  /** a test's result as every report of the run reads it, the file on this computer too */
  clean(result: TestResult): void {
    if (!this.all) return;
    this.cleanIn(result, 0);
    for (const a of result.attachments) if (a.body && /text|json|xml/.test(a.contentType)) a.body = Buffer.from(this.hide(a.body.toString('utf8')), 'utf8');
  }

  /** the texts of an object of the test runner, in place: its other reporters keep the same object */
  private cleanIn(of: object, depth: number): void {
    if (depth > 12) return;
    for (const [k, v] of Object.entries(of)) {
      if (typeof v === 'string') { if (k !== 'path') this.put(of, k, this.hide(v)); }
      else if (v !== null && typeof v === 'object' && !Buffer.isBuffer(v) && k !== 'parent') this.cleanIn(v as object, depth + 1);
    }
  }

  private put(of: object, key: string, text: string): void {
    if ((of as Record<string, unknown>)[key] !== text) (of as Record<string, unknown>)[key] = text;
  }
}

/** one per process, also when the test runner reads this file twice (its set-up and its reporter) */
const SPOT = Symbol.for('trova.hiddenValues');
const place = globalThis as unknown as Record<symbol, HiddenValues | undefined>;
export const hiddenValues: HiddenValues = place[SPOT] ??= new HiddenValues();
