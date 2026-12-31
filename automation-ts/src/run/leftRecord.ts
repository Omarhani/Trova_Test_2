import * as fs from 'node:fs';
import * as path from 'node:path';
import { RunRecords, runRecords } from './runRecords';

/** in a case's name; its title may say it in any other word, then the call its page sent tells it (DELETE_CALL) */
const DELETES = /delet|remov|حذف/i;
/** "DELETE /requests/41", "POST /DeleteRequest", "POST /requests/41/remove": addresses are written in English in any app */
const DELETE_CALL = /^DELETE |^(?:POST|PUT|PATCH) [^?#]*\/(?:delete|remove)[^/?#]*(?:\/[^/?#]*)?(?:[?#]|$)/i;

interface Book {
  /** blocks that deleted a record of this run in an earlier round */
  deletes: string[];
  /** blocks after which a record of this run may still be in the app: a save of a language was stopped, or they need such a block */
  left: string[];
}

/** the block that runs now, as it started */
interface Now {
  block: string;
  needs: string;
  records: string[];
  gone: boolean;
  sentDelete: boolean;
}

/**
 * A record made before the save of a language was stopped would stay in the app, because the case that deletes it needs the
 * stopped one. What the earlier rounds of the proof run really did says which case that is; only that one runs all the same.
 * Kept in a file of the run (the blocks run in processes one after another), without any value of the app.
 */
export class LeftRecord {
  private now: Now | undefined;

  constructor(private readonly file: () => string, private readonly store: Pick<RunRecords, 'kinds' | 'newestFirst'> = runRecords) {}

  begins(block: string, needs = ''): void {
    this.now = { block, needs: needs.trim(), records: this.records(), gone: false, sentDelete: false };
  }

  /** a check of this block read its record before the action and nothing of it after */
  wentAway(): void {
    if (this.now) this.now.gone = true;
  }

  /** a call of the block's page that the app took */
  called(method: string, url: string, status: number): void {
    if (this.now && status >= 200 && status < 300 && DELETE_CALL.test(`${method} ${url}`)) this.now.sentDelete = true;
  }

  /** the block passed: did it delete a record that was there when it started? */
  passed(title: string): void {
    const { now } = this;
    if (!now) return;
    const kept = this.records();
    const took = now.records.some((r) => !r.startsWith(HANDED) && !kept.includes(r));
    if (took || now.gone && (now.sentDelete || DELETES.test(`${title} ${now.block}`))) this.add('deletes', now.block);
  }

  /** a save of a language was stopped in this block: it, or the block it needs, may have made a record */
  stopped(): void {
    const { now } = this;
    if (now && (now.needs || this.records().some((r) => !now.records.includes(r)))) this.add('left', now.block);
  }

  /** the block it needs did not pass: true = it runs all the same, to delete the record that was left */
  deletesIt(): boolean {
    const { now } = this, book = this.read();
    if (!now || !book.left.includes(now.needs)) return false;
    this.add('left', now.block);
    return book.deletes.includes(now.block);
  }

  /** the block it needs passed, but ran only to delete the record that was left: no other case goes on from there */
  needsLeft(): string | undefined {
    const { now } = this;
    return now && this.read().left.includes(now.needs) ? `Skipped - needs '${now.needs}', which ran only to delete its record` : undefined;
  }

  forget(): void {
    fs.rmSync(this.file(), { force: true });
  }

  private records(): string[] {
    return this.store.kinds().filter((k) => !k.includes('|') || k.startsWith(HANDED)).flatMap((k) => this.store.newestFirst(k).map((id) => `${k} ${id}`));
  }

  private add(list: keyof Book, block: string): void {
    const book = this.read();
    if (book[list].includes(block)) return;
    fs.mkdirSync(path.dirname(this.file()), { recursive: true });
    fs.writeFileSync(this.file(), JSON.stringify({ ...book, [list]: [...book[list], block] }), 'utf8');
  }

  private read(): Book {
    try { return JSON.parse(fs.readFileSync(this.file(), 'utf8')) as Book; } catch { return { deletes: [], left: [] }; }
  }
}

/** the records a set-up handed to a case (caseRecords) */
const HANDED = 'caseRecord|';

export const leftRecord = new LeftRecord(() => path.resolve(__dirname, '..', '..', 'target', `left-record-${(process.env.TROVA_RUN_ID?.trim() || 'local').replace(/[^\w-]/g, '_')}.json`));
