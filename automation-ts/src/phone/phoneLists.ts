import { afterSearch, firstResult, listFailed, ListClock, oneLine, realOption } from '../core/listSearch';
import { PhoneActions } from './phoneActions';
import { ScreenSnapshot } from './screenSnapshot';

/** a list on the phone: the field that opens it, its search box, the locator every result has */
export interface PhoneList {
  field: string;
  search: string;
  option: string;
}

/** "Search and select first" on the phone: the first result of searching the value, whatever its text; the field must show it after */
export class PhoneLists extends PhoneActions {
  protected async searchAndSelectFirst(list: PhoneList, value: string, seconds: number, element: string): Promise<string> {
    const there = (await this.look()).has(list.search);
    if (!there) await this.tap(list.field, seconds, element);
    if (!(await this.isPresent(list.search, seconds))) throw listFailed(`the ${element} list has a search`, 'this list has no search');
    const before = this.results(await this.look(), list);
    await this.type(list.search, seconds, value, element);
    const clock: ListClock = { now: () => Date.now(), pause: (ms) => new Promise((r) => setTimeout(r, ms)) }; // afterSearch's look interval
    const result = await afterSearch(before, async () => this.results(await this.look(), list), seconds, clock);
    const first = 'found' in result ? firstResult(result.found, before, value, element) : undefined;
    if (first === undefined) throw listFailed(`the search for ${value} in ${element} gives a result`, 'why' in result ? result.why : 'no result');
    await this.choose(list, first, seconds, element, !there && list.search !== list.field);
    return first;
  }

  /** taps the row with this text; the field shows it after, and the list went: its search box, or its rows when the search always shows */
  private async choose(list: PhoneList, row: string, seconds: number, element: string, searchGoes: boolean): Promise<void> {
    const s = await this.lookUntil((x) => x.middle(list.option, row) !== undefined, seconds);
    const fieldShows = (x: ScreenSnapshot): boolean => x.texts(list.field).some((t) => oneLine(t).includes(row));
    if (!s || !(await this.tapMatch(s, list.option, row))) throw listFailed(`${row} is in the ${element} list`, 'it went away before it was selected');
    const held = fieldShows(s);
    const gone = (x: ScreenSnapshot): boolean => (searchGoes ? !x.has(list.search) : !held || this.results(x, list).length === 0);
    if (!(await this.lookUntil((x) => gone(x) && fieldShows(x), seconds))) throw listFailed(`${element} shows ${row}`, 'it does not show it');
  }

  private results(s: ScreenSnapshot, list: PhoneList): string[] {
    return s.texts(list.option).map(oneLine).filter(realOption);
  }
}
