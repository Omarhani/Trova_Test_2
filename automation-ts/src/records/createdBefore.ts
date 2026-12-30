import * as fs from 'node:fs';
import * as path from 'node:path';
import { saysNo } from '../api/client/saysNo';
import { holdsId } from './idInEntry';
import type { MadeRecords, RecordKey } from './madeRecords';

// All of it stands here, not beside what uses it: a project may keep its own older text of those files
/** when the run started: said by the run's set-up to every block's process; else this process's own start */
export const RUN_STARTED = 'TROVA_RUN_STARTED';
const runStart = (): number => Number(process.env[RUN_STARTED]) || performance.timeOrigin;

/** createdAt, created_on, CreationDate, dateCreated */
const CREATED = /^(created|creation)(at|on|date|time|datetime|timestamp)?(utc)?$|^(date|time)created$/;
const ISO = /^\d{4}-\d\d-\d\d([T ]\d\d:\d\d(:\d\d(\.\d+)?)?)?(Z|[+-]\d\d:?\d\d)?$/;
const MIDNIGHT = /^.00:00(:00(\.0+)?)?$/;
const MINUTE = 60_000, HOUR = 60 * MINUTE, QUARTER = 15 * MINUTE, DAY = 24 * HOUR;
/** a time without its zone: a record made now differs from now by whole quarters of an hour, give or take this */
const SLACK = 2 * MINUTE;
/** an empty date (0001-01-01, 1900, 1970) is no time */
const EMPTY = Date.UTC(2000, 0, 1);

/** the time a value says; zoned = it is sure, whatever place of the earth it was written in. undefined = none, or an empty date */
function timeOf(value: unknown): { at: number; zoned: boolean } | undefined {
  const text = String(value), ticks = /^(?:\/Date\()?(\d{10}|\d{13})(?:[+-]\d{4})?(?:\)\/)?$/.exec(text)?.[1];
  const parts = typeof value === 'string' ? ISO.exec(text) : null, [, written, , , zone] = parts ?? [];
  if (!ticks && !parts) return undefined;
  const time = written && !MIDNIGHT.test(written) ? written : undefined;
  const at = ticks ? Number(ticks) * (ticks.length === 10 ? 1000 : 1) : Date.parse(time ? `${text.replace(' ', 'T')}${zone ? '' : 'Z'}` : `${text.slice(0, 10)}T00:00Z`);
  return Number.isNaN(at) || at < EMPTY ? undefined : { at, zoned: Boolean(ticks || zone) };
}

/**
 * the value is a time from before the start, in whatever place of the earth it was written. now = when the app answered, undefined = not
 * asked; real = the app writes real times: a full quarter of an hour is one too, only midnight stays a day. Such an app may cut off the
 * seconds, so there it has a minute more
 */
function before(value: unknown, start: number, now: number | undefined, real: boolean): boolean {
  const time = timeOf(value);
  if (!time) return false;
  const { at, zoned } = time, quarter = at % QUARTER === 0;
  if (quarter && (!real || at % DAY === 0)) return dayEnd(at) < start - MINUTE;
  if (zoned || now === undefined) return at + (zoned ? 0 : 12 * HOUR) < start - (quarter ? 2 : 1) * MINUTE;
  return notNow(at - now);
}

/**
 * Many apps write only the day of creation, as midnight: 00:00 with any zone or none, or their own midnight in UTC (22:00 of the day
 * before), which is a whole quarter of an hour. So such a time is only a day: this is when it is over, the day itself in every place of the earth
 */
const dayEnd = (at: number): number => at + DAY + (at % DAY === 0 ? 12 * HOUR : 0);

/** a time without its zone that no clock on earth shows now (12 hours behind to 14 ahead); one that is still to come everywhere is no older record */
function notNow(ahead: number): boolean {
  if (ahead > 14 * HOUR + SLACK) return false;
  return ahead < -12 * HOUR - SLACK || (ahead + SLACK + DAY) % QUARTER > 2 * SLACK;
}

/**
 * The app's answer to an add holds a time of creation from before this run: the record was there already. Any language, for no
 * word is read. A time the test sent itself says nothing; the app's clock may be a minute behind. The server has the same rule
 * too, with the same rows in its test
 */
export function createdBefore(answer: unknown, asked: string, now?: number, start = runStart()): boolean {
  return olderFields(answer, asked, now, start, false).length > 0;
}

const nameOf = (field: string): string => field.toLowerCase().replace(/[_-]/g, '');

/** the times of creation the answer says of its record, with the names of their fields; one that was sent says nothing */
function timesIn(answer: unknown, asked: string): [string, unknown][] {
  const times: [string, unknown][] = [];
  for (let at = answer, deep = 0; deep < 3 && at !== null && typeof at === 'object' && !Array.isArray(at); deep++) {
    const fields = Object.entries(at);
    for (const [name, value] of fields) if (CREATED.test(nameOf(name)) && !asked.includes(String(value))) times.push([nameOf(name), value]);
    at = fields.find(([k]) => /^(data|result)$/i.test(k))?.[1];
  }
  return times;
}

/** the names of the fields that say so */
const olderFields = (answer: unknown, asked: string, now: number | undefined, start: number, real: boolean): string[] =>
  timesIn(answer, asked).filter(([, value]) => before(value, start, now, real)).map(([name]) => name);

/**
 * Which clock a time without its zone shows, if the record was made right now: by = minutes it is ahead of UTC, "none" = no clock on
 * earth shows it now. field = its name when it is a full quarter of an hour, which is a time only in an app that writes real times; else "-".
 * off = the seconds it is before or after now on that clock; "m" behind them: it says no seconds, or 00
 */
interface Shown { by: string; field: string; off: string }
function shownIn(answer: unknown, asked: string, now: number): Shown[] {
  return timesIn(answer, asked).flatMap(([name, value]) => {
    const time = timeOf(value), ahead = (time?.at ?? 0) - now;
    if (!time || time.zoned || time.at % DAY === 0 || ahead > 14 * HOUR + SLACK) return [];
    const quarters = Math.round(ahead / QUARTER);
    return [{ by: notNow(ahead) ? 'none' : String(quarters * 15), field: time.at % QUARTER === 0 ? name : '-', off: `${Math.round((ahead - quarters * QUARTER) / 1000)}${time.at % MINUTE === 0 ? 'm' : ''}` }];
  });
}

/** "createdAt":"2026-12-26T09:42:00Z" anywhere in an answer, also in one that is a list or was cut */
const SAYS_CREATED = /"([\w-]{0,8}creat[\w-]{0,20})"\s*:\s*"?([^",}\]]{10,40})/gi;
/**
 * what the run saw of the app. "app.test createdat": it writes real times there, for one of them was no full quarter of an hour. By name:
 * another field may hold only a day. "app.test new 41": it gave this id and did not say that the record is older. "app.test clock 200 180 -
 * -1 /api/requests 41": the first answer with this id, a 200, showed a clock 180 minutes ahead (Shown)
 */
const known = new Set<string>();
const inApp = (url: string, field: string): string => `${/^\w+:\/\/([^/?#]*)/.exec(url)?.[1] ?? ''} ${field}`;
/** the blocks run in processes of their own, so it stands in a file of the run too; the start of the run tells an older run's lines */
const realFile = (): string => path.resolve(__dirname, '..', '..', 'target', `real-times-${(process.env.TROVA_RUN_ID?.trim() || 'local').replace(/[^\w-]/g, '_')}.txt`);
const line = (fact: string): string => `${runStart()} ${fact}`;

function learn(fact: string): void {
  if (known.has(fact)) return;
  known.add(fact);
  try {
    fs.mkdirSync(path.dirname(realFile()), { recursive: true });
    fs.appendFileSync(realFile(), `${line(fact)}\n`);
  } catch {
    // only the other blocks do not know it
  }
}

/** what this block and the others saw; the file only grows, so it is read again only when it is longer */
let read = { of: '', facts: known };
function facts(): Set<string> {
  try {
    const own = line(''), file = realFile(), of = `${own}${fs.statSync(file).size} ${known.size} ${file}`;
    if (read.of !== of) read = { of, facts: new Set([...known, ...fs.readFileSync(file, 'utf8').split('\n').filter((l) => l.startsWith(own)).map((l) => l.slice(own.length))]) };
    return read.facts;
  } catch {
    return known;
  }
}

const isKnown = (fact: string): boolean => known.has(fact) || facts().has(fact);

/** the clocks the records of this app showed */
function clocksOf(app: string): (Shown & { status: string; at: string; id: string })[] {
  return [...facts()].filter((f) => f.startsWith(`${app}clock `)).map((f) => {
    const [status, by, field, off, at, ...id] = f.slice(app.length + 6).split(' ');
    return { status, by, field, off, at, id: id.join(' ') };
  });
}

/** the clocks of the earth that are no full hour: 9:30, 3:30 and 2:30 behind; 3:30, 4:30, 5:30, 5:45, 6:30, 8:45, 9:30, 10:30, 12:45 and 13:45 ahead */
const PART_HOURS = [-570, -210, -150, 210, 270, 330, 345, 390, 525, 570, 630, 765, 825];

/**
 * Is it the clock of this app? A record of a 201 showed it, or two records did. An app has one clock and an older record always shows
 * less than that, so for two records only the greatest one that was shown counts, and only when both are equally far from now
 */
function isClock(app: string, by: string): boolean {
  if (by === 'none') return false;
  const minutes = Number(by), all = clocksOf(app).filter((c) => c.by !== 'none' && (c.field === '-' || isKnown(app + c.field))), same = all.filter((c) => c.by === by);
  if (same.some((c) => c.status === '201')) return true;
  return (minutes % 60 === 0 || PART_HOURS.includes(minutes)) && all.every((c) => Number(c.by) <= minutes) && same.some((a) => same.some((b) => a.id !== b.id && asFar(a.off, b.off)));
}

/** made as long before the answer: 3 seconds more or less; an app that cuts off the seconds is up to a minute behind, never ahead */
const asFar = (a: string, b: string): boolean => Math.abs(parseInt(a, 10) - parseInt(b, 10)) <= ([a, b].every((off) => off.endsWith('m') && parseInt(off, 10) <= 2) ? 62 : 3);

/** the clock of the app is a later one than this: a record that shows this one was made before now */
const isBehind = (app: string, by: string): boolean => [...new Set(clocksOf(app).map((c) => c.by))].some((other) => Number(other) > Number(by) && isClock(app, other));

/** what the app answered: does it write real times of creation? A time that was sent says nothing; asked = all that was sent */
export function noteTimes(url: string, asked: string, answer: string): void {
  for (const [, name, said] of answer.matchAll(SAYS_CREATED)) {
    const field = inApp(url, nameOf(name)), value = said.replace(/\\/g, ''), at = timeOf(value)?.at;
    if (at === undefined || at % QUARTER === 0 || known.has(field) || !CREATED.test(nameOf(name)) || asked.includes(value)) continue;
    learn(field);
  }
}

/** when the app answered, by its own clock (the Date of its answer); kept beside the answer, for a project may have its own older text of its type */
const clocks = new WeakMap<object, number>();
export function dated<T extends object>(answer: T, date: string | undefined): T {
  const at = Date.parse(date ?? '');
  if (!Number.isNaN(at)) clocks.set(answer, at);
  return answer;
}
/** the app's clock for the call's event, and how many minutes this computer's is ahead of UTC: the server's own clean-up measures by them too */
export const clockOf = (answer: object): { clock?: number; zone?: number } => (clocks.has(answer) ? { clock: clocks.get(answer), zone: zoneAt(clocks.get(answer)!) } : {});
const zoneAt = (now: number): number => -new Date(now).getTimezoneOffset();

/** the ids of records the app says were made before this run, and of those it gave this process as new */
const older = new Set<string>(), made = new Set<string>();
export const isOlder = (id: string): boolean => older.has(id);
/**
 * less sure ones. mark = how it is kept: "?app.test createdat 41" is older only when that app writes real times there, "~app.test 180 - 41"
 * only when 180 minutes ahead is not that app's clock, "~app.test 0 - usual 41" (UTC, or the clock of this computer) only when the app's is a
 * later one. at = it counts only for this address
 */
const doubts: { id: string; mark: string; at?: string }[] = [];
/** the addresses that gave an id and did not say it is older */
const givenNew = new Map<string, Set<string>>();

/**
 * The app took a POST: is what it gave an older record? A time without its zone is asked too: a record made now shows the time of now on
 * the app's clock. Its first answer counts: the same record may be given once more much later. created = it says "created"
 */
export function noteAnswer(from: object, url: string, body: string, answer: string, created: boolean): void {
  note(from, url, body, answer, created, false);
}

/** an address that reads, changes or signs in: what it answers is no new record (RecordRecipe.creates on the server has the same words) */
const NO_ADD = /^((get|view|list|search|find|delete|remove|update|edit|login|signin).*|logon|logout|signout|verifycode|verifyotp|sendcode|resendcode|sendotp|otp|token|refreshtoken|authenticate|auth)$/i;
const ID_PART = /^(\d+|[0-9a-f-]{32,36})$/i;

/** the app took a POST at an address that does not say "add" and did not answer "created": an add too */
export function notePlainAdd(from: object, url: string, body: string, answer: string): void {
  if (mayAdd(url)) note(from, url, body, answer, false, true);
}

const mayAdd = (url: string): boolean => !NO_ADD.test(addressOf(url).split('/').filter((part) => part !== '' && !ID_PART.test(part)).pop() ?? '');
const addressOf = (url: string): string => url.replace(/^\w+:\/\/[^/?#]+|[?#].*$/g, '');

function note(from: object, url: string, body: string, answer: string, created: boolean, plainAdd: boolean): void {
  const id = newIdOf(answer), asked = `${url} ${body}`;
  if (id === undefined || holdsWord(asked, id)) return;
  const said = JSON.parse(answer) as unknown, now = clockOf(from).clock ?? Date.now(), start = runStart() + now - Date.now();
  const at = addressOf(url), app = inApp(url, ''), isNew = `${app}new ${id}`;
  const says = (quarters: boolean): string[] => [...olderFields(said, asked, undefined, start, quarters), ...(created && !made.has(id) ? olderFields(said, asked, now, start, quarters) : [])];
  if (says(false).length > 0) {
    if (plainAdd) doubts.push({ id, mark: id, at });
    else older.add(id);
    return;
  }
  for (const field of new Set(says(true))) doubts.push({ id, mark: `?${app}${field} ${id}`, at: plainAdd ? at : undefined });
  const usual = (by: string): boolean => by === '0' || by === String(zoneAt(now));
  const unsure = mayAdd(url) ? shows(from, app, id, at, shownIn(said, asked, now), !saysNo(said)).filter(() => !created) : [];
  for (const { by, field } of unsure) doubts.push({ id, mark: `~${app}${by} ${field}${usual(by) ? ' usual' : ''} ${id}`, at });
  if (unsure.some(({ by }) => !usual(by))) return;
  givenNew.set(id, (givenNew.get(id) ?? new Set()).add(at));
  learn(isNew);
  if (created) made.add(id);
}

/** the clocks that the first answer with this id showed, also in another block; a 201 made its record right now, if any clock shows that. An answer that says no tells no clock */
function shows(from: object, app: string, id: string, at: string, now: Shown[], tells: boolean): Shown[] {
  const status = (from as { status?: number }).status === 201 ? '201' : '200', before = clocksOf(app).filter((c) => c.id === id);
  const first = before.length === 0 && !isKnown(`${app}new ${id}`);
  if (first && tells) for (const { by, field, off } of now) learn(`${app}clock ${status} ${by} ${field} ${off} ${at} ${id}`);
  const seen = first ? now.map((c) => ({ ...c, status })) : before.filter((c) => c.at === at || (status === '200' && now.length > 0));
  return seen.filter((c) => c.status === '200' || c.by === 'none');
}

/** the same number at two addresses may be two records: when the other one gave it as new, this address does not make it older */
const elsewhere = (id: string, at: string): boolean => [...(givenNew.get(id) ?? [])].some((other) => other !== at);

/** the ids of older records this entry is or holds: they are not this run's, whatever else says so. With "?" or "~" before it: wasThere decides */
export const olderIn = (entry: string): string[] => [...new Set([...[...older].filter((id) => holdsId(entry, id)),
  ...doubts.filter((d) => holdsId(entry, d.id) && !(d.at !== undefined && elsewhere(d.id, d.at))).map((d) => d.mark)])];

/** the list of a kind's ids whose records the app says were there before this run, as olderIn gives them */
export const OLDER = '|older';

/** the app said that this record was there before the run; asked at the clean-up, when the run has seen what times the app writes */
export const wasThere = (records: MadeRecords, kind: RecordKey, id: string): boolean => trueMarks(records, kind, id).length > 0;

const trueMarks = (records: MadeRecords, kind: RecordKey, id: string): string[] => records.made({ key: kind.key + OLDER, noun: kind.noun })
  .filter((mark) => mark === id || (mark.endsWith(` ${id}`) && isTrue(mark[0], mark.slice(1, -id.length - 1))));

/** left only because nothing told the clock of its app yet: another record of the run may still tell it */
export function notSure(records: MadeRecords, kind: RecordKey, id: string): boolean {
  const marks = trueMarks(records, kind, id);
  return marks.length > 0 && marks.every((mark) => mark.startsWith('~') && !/ (none \S+|usual) /.test(mark.slice(0, -id.length)));
}

/** the rest of a mark, without its id */
function isTrue(sort: string, rest: string): boolean {
  if (sort !== '~') return sort === '?' && isKnown(rest);
  const [host, by, field, usual] = rest.split(' ');
  return (field === '-' || isKnown(`${host} ${field}`)) && !isClock(`${host} `, by) && (usual === undefined || isBehind(`${host} `, by));
}

/**
 * the answer's own Id, or a bare Data = 41 ("1" may be a count or a yes, a space makes it a text); a list or another record
 * inside it is not the new one
 */
export function newIdOf(answer: string): string | undefined {
  let at: unknown;
  try {
    at = JSON.parse(answer);
  } catch {
    return undefined;
  }
  let field = '';
  for (let deep = 0; deep < 3 && at !== null && typeof at === 'object' && !Array.isArray(at); deep++) {
    const fields = Object.entries(at);
    [field, at] = fields.find(([k]) => /^_?id$/i.test(k)) ?? fields.find(([k]) => /^(data|result)$/i.test(k)) ?? ['', undefined];
  }
  const id = typeof at === 'string' || typeof at === 'number' ? String(at).trim() : '';
  const sure = /id$/i.test(field) ? !['', '0'].includes(id) : /^data$/i.test(field) && !['0', '1'].includes(id) && /^\S+$/.test(id);
  return sure ? id : undefined;
}

export function holdsWord(text: string, word: string): boolean {
  return ` ${text} `.split(word).some((before, i, all) => i < all.length - 1 && !/[\p{L}\p{N}]$/u.test(before) && !/^[\p{L}\p{N}]/u.test(all[i + 1]));
}
