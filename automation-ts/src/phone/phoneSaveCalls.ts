import { PhoneCall } from '../report/savedAnswers';
import { CallFacts } from '../report/networkEvents';
import { CallLogReader } from './callLogReader';

/** a call as the log tells it, with what the log left out */
export interface LoggedCall extends CallFacts {
  /** the text of its answer is not in the log */
  unread?: boolean;
  /** it sent files or the like: its text is left out of the log */
  closed?: boolean;
}

export type OpenCall = Omit<LoggedCall, 'status'> & { status?: number };

/** a reader that may also tell the calls that are sent and not complete yet; status undefined = no answer so far */
export interface WaitingReader extends CallLogReader {
  waiting?(): OpenCall[];
}

/** a call of the phone's log for the book of the save: what the log does not tell is unread, never guessed */
export function saveCallOf(c: OpenCall): PhoneCall {
  const answer = whole(c.response), noStatus = c.status === 0 && !c.error;
  return { method: c.method, url: c.url, page: false, at: c.sent, body: whole(c.request), closed: c.closed, error: c.error, answer,
    status: noStatus ? 200 : c.status, unread: c.status !== 204 && (c.unread || noStatus || cut(answer)) };
}

/** the phone cuts a long line in two: put together again when only that makes it whole */
function whole(text?: string): string | undefined {
  const joined = text?.replace(/\n/g, '');
  return cut(text) && !cut(joined) ? joined : text;
}

/** JSON that is not whole */
function cut(text = ''): boolean {
  if (!/^\s*[{[]/.test(text)) return false;
  try { JSON.parse(text); return false; } catch { return true; }
}
