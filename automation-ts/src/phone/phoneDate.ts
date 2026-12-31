import { ScreenNode, ScreenSnapshot } from './screenSnapshot';

/** the month names a calendar shows, English and Arabic */
const MONTHS: string[][] = [
  ['january', 'jan', 'يناير', 'كانون الثاني'], ['february', 'feb', 'فبراير', 'شباط'], ['march', 'mar', 'مارس', 'آذار'],
  ['april', 'apr', 'أبريل', 'ابريل', 'نيسان'], ['may', 'مايو', 'أيار'], ['june', 'jun', 'يونيو', 'حزيران'],
  ['july', 'jul', 'يوليو', 'تموز'], ['august', 'aug', 'أغسطس', 'اغسطس', 'آب'], ['september', 'sep', 'sept', 'سبتمبر', 'أيلول'],
  ['october', 'oct', 'أكتوبر', 'اكتوبر', 'تشرين الأول'], ['november', 'nov', 'نوفمبر', 'تشرين الثاني'], ['december', 'dec', 'ديسمبر', 'كانون الأول'],
];
const NEXT = /(^|:id\/)(next|month_navigation_next)$/, PREV = /(^|:id\/)(prev|month_navigation_previous)$/;
const NEXT_WORDS = /next month|الشهر التالي/i, PREV_WORDS = /previous month|الشهر السابق/i;
/** {today}, {today+2}, Today / اليوم: the run's own day; anything else is a day the case asked for */
const TODAY = /^\{today([+-]\d{1,3})?}$/i, TODAY_WORD = /^(today|اليوم)$/i;

interface Day { y?: number; m?: number; d?: number }

/** letters folded, Arabic-Indic digits as 0-9, spaces joined */
const plain = (s: string): string => s.normalize('NFKC').replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660)).replace(/\s+/g, ' ').trim().toLowerCase();

function monthIn(text: string): number {
  const i = MONTHS.findIndex((names) => names.some((w) => (/^[a-z]+$/.test(w) ? new RegExp(`\\b${w}\\b`).test(text) : text.includes(w))));
  return i + 1;
}

/** a date in words ("17 December 2026", "December 2026"): its year, month and day as shown */
function readDate(raw: string): Day {
  const text = plain(raw);
  const m = monthIn(text);
  if (!m) return {};
  const year = /\b(19|20)\d{2}\b/.exec(text);
  const rest = (year ? text.replace(year[0], ' ') : text).replace(/\b0(\d)\b/g, '$1');
  const day = /\b([1-9]|[12]\d|3[01])\b/.exec(rest);
  return { m, ...(year ? { y: Number(year[0]) } : {}), ...(day ? { d: Number(day[1]) } : {}) };
}

const parts = (iso: string): Required<Day> => { const [y, m, d] = iso.split('-').map(Number); return { y, m, d }; };
const words = (n: ScreenNode): string => n.desc || n.text;

/** the day to pick, worked out at run time from the phone's day (yyyy-MM-dd); a fixed day stays */
export function dayOf(value: string, today: string): string {
  const t = TODAY.exec(value.trim());
  if (!t && !TODAY_WORD.test(value.trim())) return value.trim();
  const day = new Date(`${today}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + Number(t?.[1] ?? 0));
  return day.toISOString().slice(0, 10);
}

/** the calendar's cell of this day (its own words name the whole date) */
export function dayCell(s: ScreenSnapshot, iso: string): ScreenNode | undefined {
  const w = parts(iso);
  return s.nodes.find((n) => { const r = readDate(words(n)); return r.d === w.d && r.m === w.m && (r.y === undefined || r.y === w.y); });
}

/** the arrow towards the day's month (next when it is later than the month shown), else undefined */
export function monthArrow(s: ScreenSnapshot, iso: string): ScreenNode | undefined {
  const w = parts(iso);
  const shown = s.nodes.map((n) => readDate(words(n))).find((r) => r.m && r.y);
  if (!shown) return undefined;
  const next = shown.y! * 12 + shown.m! < w.y * 12 + w.m;
  return s.nodes.find((n) => (next ? NEXT : PREV).test(n.id) || (next ? NEXT_WORDS : PREV_WORDS).test(`${n.desc} ${n.text}`));
}

/** the field shows this day: in words, or in numbers (year with day and month, either order) */
export function showsDay(text: string, iso: string): boolean {
  const w = parts(iso);
  const r = readDate(text);
  if (r.y && r.d) return r.y === w.y && r.m === w.m && r.d === w.d;
  const n = (plain(text).match(/\d+/g) ?? []).map(Number);
  for (let i = 0; i + 2 < n.length; i++) {
    const [a, b, c] = n.slice(i, i + 3);
    if ((a === w.y && b === w.m && c === w.d) || (c === w.y && ((a === w.d && b === w.m) || (a === w.m && b === w.d)))) return true;
  }
  return false;
}
