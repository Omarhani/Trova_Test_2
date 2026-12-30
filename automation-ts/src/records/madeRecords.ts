import { RunRecords, runRecords } from '../run/runRecords';
import { answersLeft } from './givenByApp';
import { besideId } from './idInEntry';
import { proofsOf } from './keptProof';
import { readableByOlder } from './olderCleanUp';
import { sayAddress } from './ownAddress';

/** a kind of record by its store key and its plain name ("work plan") - all a maker needs to register what it made */
export interface RecordKey {
  readonly key: string;
  readonly noun: string;
}

const BY_TEST = '|deletedByTest', TWICE = '|twice';

/**
 * The ONE place every set-up maker registers what it made and every clean-up block drains, for any
 * system: per kind, the ids (or unique names) this run made. Kept in the run's records file (blocks run in other
 * workers). A record a test deleted itself is moved aside, so the clean-up reads it back instead of claiming it gone.
 */
export class MadeRecords {
  constructor(private readonly store: RunRecords) {}

  /** the record is made (or may be, from now on): the clean-up deletes it */
  keep(kind: RecordKey, entry: string): void {
    sayAddress(this, kind);
    const answers = answersLeft();
    if (!this.made(kind).includes(entry)) this.store.keep(kind.key, entry);
    else if (!kind.key.includes('|') && !this.keptTwice(kind, entry)) this.store.keep(kind.key + TWICE, entry);
    if (answersLeft() < answers) return; // the store kept the proof: the next answer is another record's
    // a project's own older runRecords.ts keeps no proof
    for (const [list, value] of proofsOf(kind.key, entry)) if (!this.store.newestFirst(list).includes(value)) this.store.keep(list, value);
  }

  /** the same entry was kept more than once: the app may have two records of that name */
  keptTwice(kind: RecordKey, entry: string): boolean {
    return this.store.newestFirst(kind.key + TWICE).includes(entry);
  }

  /** what the run made and has not cleaned up, newest first */
  made(kind: RecordKey): string[] {
    readableByOlder(this, kind);
    return this.store.newestFirst(kind.key);
  }

  /** a test deleted the record itself: the clean-up only reads it back */
  deletedByTest(kind: RecordKey, entry: string): void {
    this.store.forget(kind.key, entry);
    if (!this.deletedByTestOf(kind).includes(entry)) this.store.keep(kind.key + BY_TEST, entry);
  }

  /** the same, when only the id is known: in every kind that has it, also beside a name ("41 Trip") */
  deletedByTestAnyKind(entry: string): void {
    for (const key of this.store.kinds()) {
      if (key.includes('|')) continue;
      for (const kept of this.store.newestFirst(key)) if (kept === entry || besideId(kept, entry)) this.deletedByTest({ key, noun: 'record' }, kept);
    }
  }

  deletedByTestOf(kind: RecordKey): string[] {
    return this.store.newestFirst(kind.key + BY_TEST);
  }

  /** the record is proved gone: off every list */
  forget(kind: RecordKey, entry: string): void {
    this.store.forget(kind.key, entry);
    this.store.forget(kind.key + BY_TEST, entry);
    this.store.forget(kind.key + TWICE, entry);
  }
}

/** the run's made records (same file as the run's records) */
export const madeRecords = new MadeRecords(runRecords);
