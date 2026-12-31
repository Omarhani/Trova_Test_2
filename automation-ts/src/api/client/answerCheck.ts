import { saysNo } from './saysNo';

/** what must come back: a field of the answer by its place ("Data.List[].Status"; [] = each record of the list), or ANSWER */
export interface AnswerCheck {
  field: string;
  rule: 'IS' | 'IS_NOT' | 'HAS' | 'HAS_NOT' | 'THERE';
  value?: string;
}

/** one check as the report shows it */
export interface CheckLine {
  field: string;
  rule: AnswerCheck['rule'];
  expected: string | null;
  actual: string;
  passed: boolean;
}

/** kept: value name -> what came back; lost: the plain why of each value that could not be kept */
export interface AnswerRead {
  passed: boolean;
  checks: CheckLine[];
  kept: Record<string, string>;
  lost: string[];
}

const ANSWER = 'ANSWER';
const SUCCESS = 'Success';
const NOTHING = 'Nothing came back';

/**
 * An answer read against its checks. All checks on one list speak of the SAME record of it; when a list has only "is not" /
 * "does not have" checks, no record may break them. With no check on the answer itself the app must still say yes: a
 * refused, empty or unreadable answer never passes. A value is kept from the record the checks found.
 */
export function readAnswer(status: number, body: string, checks: AnswerCheck[], keeps: Record<string, string> = {}): AnswerRead {
  const a = new Answer(status, body);
  const lines: CheckLine[] = checks.some(asksSuccess) ? [] : [{ field: ANSWER, rule: 'IS', expected: SUCCESS, actual: a.said, passed: a.yes }];
  a.look(checks);
  lines.push(...checks.map((c) => a.line(c)));
  const out: AnswerRead = { passed: lines.every((l) => l.passed), checks: lines, kept: {}, lost: [] };
  for (const [name, from] of Object.entries(keeps)) {
    const [value, why] = a.keep(from);
    if (why === undefined) out.kept[name] = value;
    else out.lost.push(`{${name}} was not kept: ${why}`);
  }
  return out;
}

function asksSuccess(c: AnswerCheck): boolean {
  return c.field === ANSWER && (c.value ?? '').trim().toLowerCase() === 'success';
}
function negative(c: AnswerCheck): boolean {
  return c.rule === 'IS_NOT' || c.rule === 'HAS_NOT';
}
/** the list a place is in ("Data.List[]"); undefined = in no list */
function listOf(place: string): string | undefined {
  return (place.includes('[]') ? place.slice(0, place.indexOf('[]') + 2) : undefined);
}
function inRecord(place: string): string {
  return place.slice((listOf(place) ?? '').length).replace(/^\./, '');
}

class Answer {
  readonly yes: boolean;
  readonly said: string;
  private readonly no: boolean;
  private readonly json: unknown;
  /** per list: the records every check on it is true for, and the one shown */
  private readonly fits = new Map<string, unknown[]>();
  private readonly shown = new Map<string, unknown>();

  constructor(status: number, body: string) {
    const json = parsed(body);
    this.json = json;
    const word = json !== undefined && (json === null || typeof json !== 'object') ? String(json).trim() : undefined;
    const taken = status >= 200 && status < 300;
    const empty = !body.trim() || this.json === null || word === '';
    this.no = !taken || saysNo(this.json) || word?.toLowerCase() === 'false';
    this.yes = !this.no && (empty ? status === 204 : json !== undefined);
    this.said = this.yes ? SUCCESS : !taken ? `The app answered ${status}` : this.no ? 'The app said no' : empty ? NOTHING : 'The answer could not be read';
  }

  look(checks: AnswerCheck[]): void {
    for (const list of new Set(checks.map((c) => listOf(c.field)).filter((l) => l !== undefined))) {
      const own = checks.filter((c) => listOf(c.field) === list);
      if (own.every(negative)) continue;
      const all = at(this.json, list);
      const score = (r: unknown): number => own.filter((c) => proves(r, inRecord(c.field), c)).length;
      this.fits.set(list, all.filter((r) => score(r) === own.length));
      const best = [...all].sort((x, y) => score(y) - score(x))[0];
      if (best !== undefined) this.shown.set(list, best);
    }
  }

  line(c: AnswerCheck): CheckLine {
    if (c.field === ANSWER) return this.answerLine(c);
    const list = listOf(c.field);
    if (list === undefined) return shownLine(c, values(this.json, c.field), proves(this.json, c.field, c));
    const place = inRecord(c.field);
    if (!this.fits.has(list)) {
      const all = at(this.json, list);
      const bad = all.find((r) => !holds(values(r, place), c));
      const isList = at(this.json, list.slice(0, -2)).some(Array.isArray);
      return shownLine(c, bad === undefined ? values(this.json, c.field) : values(bad, place),
        this.yes && bad === undefined && isList && (all.length === 0 || all.some((r) => present(r, place))));
    }
    const record = this.shown.get(list);
    return shownLine(c, record === undefined ? [] : values(record, place), record !== undefined && proves(record, place, c));
  }

  keep(from: string): [string, string?] {
    if (!this.yes) return ['', this.said];
    const list = listOf(from);
    const records = list === undefined ? [this.json] : this.fits.get(list) ?? at(this.json, list);
    if (records.length > 1) return ['', `${records.length} records came back - add a check that only one of them fits`];
    const found = [...new Set(records.flatMap((r) => values(r, list === undefined ? from : inRecord(from))).filter((v) => v.trim() !== ''))];
    if (found.length === 1) return [found[0]];
    return ['', found.length === 0 ? 'it did not come back' : `${found.length} values came back`];
  }

  private answerLine(c: AnswerCheck): CheckLine {
    if (asksSuccess(c)) return { field: c.field, rule: c.rule, expected: SUCCESS, actual: this.said, passed: c.rule === 'IS' || c.rule === 'HAS' ? this.yes : this.no };
    const whole = this.json === undefined ? [] : [JSON.stringify(this.json)];
    return shownLine(c, whole, holds(whole.length ? whole : [''], c));
  }
}

/** true for the record, and it has the field: one it does not have proves no "is not" */
function proves(record: unknown, place: string, c: AnswerCheck): boolean {
  return holds(values(record, place), c) && (!negative(c) || present(record, place));
}

/** the record has the field (an empty one counts; of a list inside the record, the list) */
function present(record: unknown, place: string): boolean {
  return at(record, listOf(place)?.slice(0, -2) ?? place).length > 0;
}

function holds(actual: string[], c: AnswerCheck): boolean {
  const want = (c.value ?? '').trim();
  const has = (v: string): boolean => v.toLowerCase().includes(want.toLowerCase());
  switch (c.rule) {
    case 'IS': return actual.some((v) => same(v, want));
    case 'IS_NOT': return !actual.some((v) => same(v, want));
    case 'HAS': return want !== '' && actual.some(has);
    case 'HAS_NOT': return !actual.some(has);
    default: return actual.some((v) => v.trim() !== '');
  }
}

const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

/** the same text, number, yes / no, or the same day when only a day is asked for */
function same(v: string, want: string): boolean {
  if (v.trim() === want) return true;
  if (/^(yes|no)$/i.test(want)) return v.toLowerCase() === (/^yes$/i.test(want) ? 'true' : 'false');
  if (/^\d{4}-\d{2}-\d{2}$/.test(want)) return v.startsWith(`${want}T`);
  return NUMBER.test(v.trim()) && NUMBER.test(want) && Number(v) === Number(want) && Number.isSafeInteger(Math.trunc(Number(v)));
}

function shownLine(c: AnswerCheck, actual: string[], passed: boolean): CheckLine {
  const some = actual.filter((v) => v.trim() !== '').slice(0, 3).map((v) => (v.length > 200 ? `${v.slice(0, 200)}…` : v));
  return { field: c.field, rule: c.rule, expected: c.value ?? null, actual: some.join(', ') || NOTHING, passed };
}

/** the JSON; undefined = none. A number too long for a computer's number (a record's id) stays as it was written */
function parsed(body: string): unknown {
  const asWritten = (_: string, v: unknown, as?: { source?: string }): unknown =>
    (typeof v === 'number' && Number.isInteger(v) && !Number.isSafeInteger(v) ? as?.source ?? v : v);
  try {
    return body.trim() ? JSON.parse(body, asWritten as (key: string, value: unknown) => unknown) : undefined;
  } catch {
    return undefined;
  }
}

/** the values at a place; every [] takes each entry of the list */
function at(from: unknown, place: string): unknown[] {
  let now: unknown[] = from === undefined ? [] : [from];
  for (const part of place.split('.').filter(Boolean)) {
    const name = part.replace(/(\[])+$/, '');
    if (name) now = now.flatMap((n) => (n !== null && typeof n === 'object' && !Array.isArray(n) && name in n ? [(n as Record<string, unknown>)[name]] : []));
    for (let lists = (part.length - name.length) / 2; lists > 0; lists--) now = now.flatMap((n) => (Array.isArray(n) ? n : []));
  }
  return now;
}

const values = (from: unknown, place: string): string[] =>
  at(from, place).filter((v) => v !== null).map((v) => (typeof v === 'object' ? JSON.stringify(v) : String(v)));
