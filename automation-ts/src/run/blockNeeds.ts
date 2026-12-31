import * as fs from 'node:fs';
import * as path from 'node:path';

/** the block parameter that names the block this one needs: <parameter name="needsBlock" value="<block name>"/> */
export const NEEDS_BLOCK = 'needsBlock';

/** a test's end as the run screen got it */
export type BlockEnd = 'pass' | 'fail' | 'blocked' | 'skip';

/** <automation-ts>/target/run-blocks-<run>.json (git-ignored), 'local' outside a platform run */
export function blockBookFile(env: NodeJS.ProcessEnv = process.env): string {
  const run = (env.TROVA_RUN_ID?.trim() || 'local').replace(/[^\w-]/g, '_');
  return path.resolve(__dirname, '..', '..', 'target', `run-blocks-${run}.json`);
}

const STARTED = 'started';
type Book = Record<string, Record<string, BlockEnd | typeof STARTED>>;

/**
 * How each block of the run ended, test by test - written by the live reporter, read by every later block's own
 * process. A later try of the same test replaces its earlier end. No value of the app is in it.
 */
export class BlockBook {
  constructor(private readonly file: () => string = () => blockBookFile()) {}

  /** a test of the block started: until it ends it counts as not passed (a process that stops leaves it so) */
  began(block: string, testId: string): void {
    const book = this.read();
    if (book[block]?.[testId] === undefined) this.write({ ...book, [block]: { ...book[block], [testId]: STARTED } });
  }

  ended(block: string, testId: string, end: BlockEnd): void {
    const book = this.read();
    this.write({ ...book, [block]: { ...book[block], [testId]: end } });
  }

  private write(book: Book): void {
    const file = this.file();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(`${file}.part`, JSON.stringify(book));
    fs.renameSync(`${file}.part`, file);
  }

  /** true: every test of the block passed; false: one did not or never ended; undefined: the block did not start in this run */
  passed(block: string): boolean | undefined {
    const ends = this.read()[block];
    if (!ends) return undefined;
    return Object.values(ends).every((e) => e === 'pass');
  }

  forget(): void {
    fs.rmSync(this.file(), { force: true });
  }

  private read(): Book {
    try {
      return JSON.parse(fs.readFileSync(this.file(), 'utf8')) as Book;
    } catch {
      return {};
    }
  }
}

export const blockBook = new BlockBook();

/**
 * the skip reason of a block whose needed block did not pass; undefined = it runs. A needed block that started and left
 * no end (its process stopped before it said one) did not pass either; a block that never started in this run (one case
 * picked from the suite, a proof run) never stops it. The words are the ones the run screen shows as they are.
 */
export function needsSkip(params: Record<string, string>, book: Pick<BlockBook, 'passed'>): string | undefined {
  const needed = params[NEEDS_BLOCK]?.trim() ?? '';
  if (!needed || needed.startsWith('${')) return undefined;
  return book.passed(needed) === false ? `Skipped - needs '${needed}', which did not pass` : undefined;
}
