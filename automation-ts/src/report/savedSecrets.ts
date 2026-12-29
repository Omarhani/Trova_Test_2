import { hiddenValues } from '../run/hiddenValues';
import { asObject, asText, section } from '../run/runDataFile';

/**
 * The run's saved secret values (Test Data -> Credentials: a field ticked secret, or a password, one-time code, PIN, key
 * ...) in every digit form a phone may show - compared in memory only, never logged. The account code, user name and
 * every other value stay plain.
 */
const SECRET_NAME = /pass|pwd|secret|token|api[-_]?key|otp|pin$|private/i;
const DIGITS = ['0123456789', '٠١٢٣٤٥٦٧٨٩', '۰۱۲۳۴۵۶۷۸۹'];
const MIN_LENGTH = 4; // shorter values would hide ordinary numbers

function digitForms(v: string): string[] {
  const latin = [...v].map((c) => { for (const set of DIGITS) { const i = set.indexOf(c); if (i >= 0) return String(i); } return c; }).join('');
  if (!/\d/.test(latin)) return [v];
  return [...new Set([v, ...DIGITS.map((set) => latin.replace(/\d/g, (d) => set[Number(d)]))])];
}

/** the saved secret values of the run's file; none without one */
export function savedSecretValues(read: (name: string) => Record<string, unknown> = section): string[] {
  const out = new Set<string>();
  try {
    const ticked = asObject(read('secretFields') as never);
    for (const [login, fields] of Object.entries(read('logins'))) {
      const marked = new Set((Array.isArray(ticked[login]) ? ticked[login] as unknown[] : []).map(String));
      for (const [k, v] of Object.entries(asObject(fields as never))) {
        const value = asText(v as never);
        if (value.length >= MIN_LENGTH && (marked.has(k) || SECRET_NAME.test(k))) for (const f of digitForms(value)) out.add(f);
      }
    }
  } catch { /* no run file: nothing saved */ }
  return [...out];
}

const plainName = (s: string): string => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/**
 * May the value of a login's field be shown as typed? true = surely: the run's file lists the field as plain and no hidden
 * field of that login has the same value; false = a login's field that stays hidden; undefined = not a login's value.
 */
export function plainLoginValue(field: string, value: string, login?: string, read: (name: string) => Record<string, unknown> = section): boolean | undefined {
  const listed = read('plainFields');
  let answer: boolean | undefined;
  for (const [name, saved] of Object.entries(read('logins'))) {
    const marks = listed[name];
    if (!Array.isArray(marks) || (login !== undefined && name.toLowerCase() !== login.trim().toLowerCase())) continue;
    const same = Object.entries(asObject(saved as never)).filter(([, v]) => asText(v as never) === value).map(([k]) => k);
    if (!same.some((k) => plainName(field).includes(plainName(k)))) continue;
    if (same.some((k) => !marks.includes(k))) return false;
    answer = true;
  }
  return answer;
}

/** a value typed on the phone: a whole saved secret, or one more character of one typed one box at a time */
export class SecretTyping {
  private row = '';

  constructor(private readonly values: () => string[] = () => [...savedSecretValues(), ...hiddenValues.texts()]) {}

  isSecret(value: string): boolean {
    const all = this.values();
    if (all.includes(value)) return this.restart(false) || true;
    if ([...value].length !== 1) return this.restart(false);
    const next = this.row + value;
    if (all.some((s) => s.startsWith(next))) {
      this.row = all.includes(next) ? '' : next;
      return true;
    }
    this.row = all.some((s) => s.startsWith(value)) ? value : '';
    return this.row !== '';
  }

  private restart(answer: boolean): boolean {
    this.row = '';
    return answer;
  }
}

/** the run's one record (one per test process) */
export const secretTyping = new SecretTyping();
