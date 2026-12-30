import type { Locator } from '@playwright/test';

/** the plain reason a count fails with */
export const LIST_CLOSED = 'The list is closed. Open it before you count.';

/** a locator of plain elements only ("tbody tr", "//table//tr", a role): it finds every list of the page, it names none */
const WIDE = /^(locator|getByRole)\('(xpath=)?[\w\s>,*/]+'\)$/;

/** true when a match sits in a part the page itself marks as closed (closedMatch, leftTab) */
export async function inClosedPart(all: Locator): Promise<boolean> {
  const asked = String(all);
  if (!await all.evaluateAll(closedMatch, [])) return all.evaluateAll(leftTab, asked.replace(/\\/g, ''));
  if (!WIDE.test(asked)) return true;
  const days = await all.evaluateAll(calendarDays);
  return !days.length || all.evaluateAll(closedMatch, days);
}

/**
 * Runs in the page. Closed = a closed details, or a part whose control says aria-expanded=false: the control names it
 * (aria-controls) or is the header right before it; a menu or a pick list in that header is not the fold of the list, unless it
 * is the whole title. A plain "Filters" button right before a hidden table counts as its header too: the page gives no other sign.
 * shortcut: a closed part the page does not mark counts 0, until pages show another sign of it.
 */
function closedMatch(all: Element[], skipped: number[]): boolean {
  const left = new Set(skipped);
  const shown = (e: Element): boolean => e.checkVisibility({ visibilityProperty: true });
  const HEADING = 'h1, h2, h3, h4, h5, h6, [role=heading]';
  const popup = (c: Element): boolean => c.getAttribute('role') === 'combobox' || (c.getAttribute('aria-haspopup') ?? 'false') !== 'false';
  const names = (c: Element): string[] => (c.getAttribute('aria-controls') ?? '').split(/\s+/).filter((id) => document.getElementById(id));
  const letters = (e: Element): string => (e.textContent ?? '').replace(/[^\p{L}]/gu, '');
  /** the title says that it opens something else than the list under it: a part that is not in the page yet, or a menu that has its name */
  const opensOther = (c: Element): boolean => c.hasAttribute('aria-controls')
    || c.id !== '' && [...document.querySelectorAll('[role=menu], [role=listbox]')].some((m) => (m.getAttribute('aria-labelledby') ?? '').split(/\s+/).includes(c.id));
  /** the button is the whole title, and its "true" does not say what kind of pop-up it opens; without another sign it is the fold of the list */
  const isTitle = (c: Element, header: Element): boolean => c.getAttribute('aria-haspopup') === 'true' && c.getAttribute('role') !== 'combobox'
    && header.matches(HEADING) && letters(c) !== '' && letters(c) === letters(header) && !opensOther(c);
  const closers = [...document.querySelectorAll('[aria-expanded="false"]')].filter(shown);
  const cells = (row: Element): number => (row as HTMLTableRowElement).cells.length;

  /** the header right before a hidden part: the control or its heading; over a table row the row with other cells (a brother is no header) */
  const headerOf = (part: Element): Element | null => {
    let before = part.previousElementSibling;
    if (part instanceof HTMLTableRowElement) {
      while (before && !shown(before) && cells(before) === cells(part)) before = before.previousElementSibling;
      return before && cells(before) !== cells(part) ? before : null;
    }
    if (before?.matches(HEADING)) return before;
    const brother = before?.tagName === part.tagName && before.getAttribute('role') === part.getAttribute('role');
    return before?.hasAttribute('aria-expanded') && !brother ? before : null;
  };
  const closedByControl = (part: Element): boolean => {
    if (part.id && closers.some((c) => names(c).includes(part.id))) return true;
    const header = shown(part) ? null : headerOf(part);
    return !!header && closers.some((c) => (!popup(c) || isTitle(c, header)) && header.contains(c) && names(c).length === 0);
  };
  const closedDetails = (part: Element): boolean => {
    const box = part.parentElement;
    return box instanceof HTMLDetailsElement && !box.open && part.tagName !== 'SUMMARY' && shown(box);
  };
  return all.some((match, i) => {
    if (left.has(i)) return false;
    for (let part: Element | null = match; part; part = part.parentElement) {
      if (closedDetails(part) || closedByControl(part)) return true;
    }
    return false;
  });
}

/**
 * Runs in the page: the matches that are days of a calendar while an empty table is open: 7 cells wide, 8 with the week first, and the
 * numbers run on day by day for 4 weeks or more. A wide locator finds the calendar of a closed filter panel too; it is not the list.
 */
function calendarDays(all: Element[]): number[] {
  const shown = (e: Element): boolean => e.checkVisibility({ visibilityProperty: true });
  /** 0 = no day; the low 4 bits of a Latin, Arabic or Persian digit are its value */
  const dayOf = (word: string): number => /^[0-9\u0660-\u0669\u06F0-\u06F9]{1,2}$/.test(word) ? [...word].reduce((n, c) => n * 10 + (c.charCodeAt(0) & 15), 0) : 0;
  const isCalendar = (table: HTMLTableElement): boolean => {
    const weeks = [...table.rows].map((row) => [...row.cells].filter((c) => c.tagName === 'TD')).filter((days) => days.length);
    if (!weeks.every((days) => days.length === 7 || days.length === 8)) return false;
    const days = weeks.flatMap((week) => week.slice(-7)).map((d) => (d.textContent ?? '').trim()).filter(Boolean).map(dayOf);
    return days.length >= 28 && days.every((day, i) => day > 0 && day < 32 && (i === 0 || day === days[i - 1] + 1 || (day === 1 && days[i - 1] > 27)));
  };
  const tables = [...document.querySelectorAll('table')];
  if (!tables.some((t) => shown(t) && ![...t.querySelectorAll('tbody tr')].some(shown))) return [];
  const calendars = new Set<Element | null>(tables.filter((t) => !shown(t) && isCalendar(t)));
  return all.flatMap((match, i) => calendars.has(match.closest('table')) ? [i] : []);
}

/**
 * Runs in the page; asked = the locator in words. True when a match sits in the part of a tab that is not open and the locator names
 * the id of that part or of a list in it. Any other locator may ask for the open tab: its list is empty, or the record moved. A part
 * the open tab names too is the open list.
 */
function leftTab(all: Element[], asked: string): boolean {
  const shown = (e: Element): boolean => e.checkVisibility({ visibilityProperty: true });
  const partsOf = (open: boolean): (HTMLElement | null)[] => [...document.querySelectorAll(`[role=tab][aria-selected="${open}"]`)].filter(shown)
    .flatMap((t) => (t.getAttribute('aria-controls') ?? '').split(/\s+/).map((id) => document.getElementById(id)));
  const ofOpenTab = partsOf(true);
  const parts = partsOf(false).filter((part): part is HTMLElement => !!part && !shown(part) && !ofOpenTab.includes(part));
  const asksFor = (e: Element): boolean => !!e.id && new RegExp(`(#|(?<![\\w-])id=["']?)${e.id.replace(/[^\w-]/g, '\\$&')}(?![\\w-])`).test(asked);
  const lists = 'table, tbody, ul, ol, [role=table], [role=grid], [role=list]';
  return parts.some((part) => {
    const named = [part, ...part.querySelectorAll(lists)].filter(asksFor);
    return all.some((match) => match !== part && named.some((e) => e.contains(match)));
  });
}
