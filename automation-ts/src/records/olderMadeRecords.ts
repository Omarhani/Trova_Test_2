import { MadeRecords, RecordKey } from './madeRecords';
import { readableByOlder } from './olderCleanUp';

/** a project's own older text of madeRecords.ts does not make a kind readable for an own older clean-up: done here, loaded by lines.ts */
const older = MadeRecords.prototype;
if (!Object.hasOwn(older, 'keptTwice')) {
  const made = older.made;
  older.made = function (this: MadeRecords, kind: RecordKey): string[] {
    readableByOlder(this, kind);
    return made.call(this, kind);
  };
}
