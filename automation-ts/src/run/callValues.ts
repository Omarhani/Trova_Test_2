import { accountClock } from '../data/appClock';
import type { Json, JsonObject } from './runDataFile';

/** a {name} in a value, in any language; never JSON like {"a":1} */
const NAME = /\{([\p{L}_][\p{L}\p{M}\p{N}_ .:-]{0,80})\}/gu;
const DAY = /\{today([+-]\d{1,3})?}/gi;

export const fold = (name: string): string => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** a value by its name in any spelling ("LeaveID" = leave_id); undefined = none */
export function foldedIn(values: Record<string, string>, name: string): string | undefined {
  return Object.entries(values).find(([k]) => fold(k) === fold(name))?.[1];
}

export const namesIn = (text: string): string[] => [...text.matchAll(NAME)].map((m) => m[1].trim());

/** every {name} with the first source that has it and {today+1} as a day; one with no value stays as written */
export function fillNames(text: string, from: ((name: string) => string | undefined)[], today: string = accountClock.today()): string {
  const dated = text.replace(DAY, (_, days?: string) => {
    const day = new Date(`${today}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() + Number(days ?? 0));
    return day.toISOString().slice(0, 10);
  });
  return dated.replace(NAME, (whole, name: string) => {
    for (const source of from) {
      const value = source(name.trim());
      if (value !== undefined) return value;
    }
    return whole;
  });
}

/** the body the values make, each at its place ("data.FromDate"; $ = the whole body); undefined = the call sends none */
export function bodyOf(values: { field: string; in: string; kind?: string; value: string }[]): Json | undefined {
  const rows = values.filter((v) => v.in === 'body');
  const whole = rows.find((v) => v.field === '$');
  if (whole) return typed(whole);
  if (rows.length === 0) return undefined;
  const root: JsonObject = {};
  for (const v of rows) {
    const place = v.field.split('.');
    const last = place.pop() as string;
    let at = root;
    for (const part of place) {
      const next = at[part];
      at = next !== null && typeof next === 'object' && !Array.isArray(next) ? next : (at[part] = {});
    }
    at[last] = typed(v);
  }
  return root;
}

/** a number too long for a computer's number (a record's id) goes out as it is written */
function number(t: string, text: string): Json {
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t)) return text;
  const n = Number(t);
  if (!Number.isInteger(n) || Number.isSafeInteger(n)) return n;
  const raw = (JSON as unknown as { rawJSON?: (t: string) => Json }).rawJSON;
  return raw ? raw(t) : text;
}

function typed(v: { kind?: string; value: string }): Json {
  const t = v.value.trim();
  if (!v.kind || v.kind === 'text' || v.kind === 'date') return v.value;
  if (t === '') return null;
  if (v.kind === 'yes or no') return /^(true|yes)$/i.test(t) ? true : /^(false|no)$/i.test(t) ? false : v.value;
  if (v.kind === 'number' || v.kind === 'any') return number(t, v.value);
  try {
    return JSON.parse(v.value) as Json;
  } catch {
    return v.value;
  }
}
