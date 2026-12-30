import type { RecordRow } from '../records/recordRows';
import { waitFor } from '../core/dynamicWait';
import { requestsInFlight } from './netBusy';
import { WebForms } from './webForms';

/** a list on the page: the locator of every row, and what is read inside one row (By.xpath(".//...") or By.cssSelector) */
export interface RowParts {
  row: string;
  name: string;
  state: string;
  /** the record's own number, when the page shows it */
  number?: string;
}

/** The rows of a list as records: name and state are read inside the same row, in one read of the page. */
export class WebRows extends WebForms {
  /** the shown rows; two texts for one part are joined, so they equal neither of them */
  protected async recordRows(parts: RowParts): Promise<RecordRow[]> {
    return this.all(parts.row).evaluateAll((rows, p) => {
      const shown = (e: Element): boolean => e.getClientRects().length > 0;
      const inside = (row: Element, selector: string): Element[] => {
        if (!selector.startsWith('xpath=')) return [...row.querySelectorAll(selector.replace(/^css=/, ''))];
        const found = document.evaluate(selector.slice(6).replace(/^\/\//, './/'), row, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
        return Array.from({ length: found.snapshotLength }, (_, i) => found.snapshotItem(i) as Element).filter((e) => row.contains(e));
      };
      const text = (row: Element, selector: string): string =>
        inside(row, selector).filter(shown).map((e) => (e as HTMLElement).innerText.trim()).filter(Boolean).join(' / ');
      return rows.filter(shown).map((row) => ({ name: text(row, p.name), state: text(row, p.state), ...(p.number ? { number: text(row, p.number) } : {}) }));
    }, parts);
  }

  /** the page loaded again from the app: what it shows next is the app's answer, not what the last click drew */
  protected async loadRecordsAgain(): Promise<void> {
    let quiet = 0;
    // a click just made may still be on its way to the app: loading now would cut it off
    await waitFor(() => (quiet = requestsInFlight(this.page) === 0 ? quiet + 1 : 0) >= 3, { maxMs: 15_000, everyMs: 150 });
    this.say('open', 'The page, loaded again', '');
    await this.guarded(() => this.page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 }));
    this.picture();
  }
}
