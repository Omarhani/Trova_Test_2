import { holdsWord, isOlder, newIdOf } from './createdBefore';
import { besideId, endsWithId, nameBeside } from './idInEntry';

/** an id the app gave: what was sent for it, the address, is that a plain list of records, and the kind that used it up */
interface Given { id: string; asked: string; at: string; listed: boolean; by?: string }

/** the ids the app gave for the records this process made */
const given: Given[] = [];

/** the last part of the address is one word for things (/requests), not for what to do with them (/requests/archive, /process, /status), and no sign-in */
const THINGS = /\/[A-Z]?[a-z]+s(?<!ss|us|is|[Ss]essions|[Tt]okens|[Ll]ogins)\/?$/;
/** the app says in its answer that the record was there before */
const WAS_THERE = /"[^"]*(messages?|msg|details?|reason|info|warnings?|errors?|code|status|state)":\[?"([^"\\]|\\.)*(exist|already|duplicat|found|موجود|مسبق)|"[^"]*(exist|already|duplicat)[^"]*":true|"(is)?_?(new|created)":false/i;

/**
 * The app answered a POST with 201 "created": asked = all that was sent. An answer 200 proves nothing: a save by name or a count
 * looks the same. An id that was sent is an older record's, not a new one.
 * "/leave-requests" is not told from "/approve-requests": such an address (listed = false) counts only for a kind that names it.
 * reads = the address looks like one that only reads (/issues)
 */
export function appMadeRecord(url: string, body: string, answer: string, reads = false): void {
  const id = newIdOf(answer), asked = `${url} ${body}`, at = url.replace(/^\w+:\/\/[^/]+|[?#].*$/g, '');
  if (id === undefined || holdsWord(asked, id)) return;
  if (!isOlder(id) && !WAS_THERE.test(JSON.stringify(JSON.parse(answer)))) given.push({ id, asked, at, listed: !reads && THINGS.test(at) });
}

/**
 * The id the app gave for a new record that this entry is, or has beside the name that was sent for it ("123 Annual leave": the
 * number of another record proves nothing for "12 days leave"); two that fit = none is sure. One answer counts for one kept record: another kind may
 * have the same number
 */
export function takeGiven(entry: string, key = ''): string | undefined {
  const fit = fitting(entry, given.filter((g) => g.listed && g.by === undefined));
  if (new Set(fit.map((g) => g.id)).size !== 1) return undefined;
  fit[0].by = key;
  return fit[0].id;
}

/**
 * Every address that gave an id this entry is or holds, as [id, address] ("?" before one that is no plain list of records):
 * the clean-up knows the kinds and says which one counts. Asked before takeGiven; what this kind used up itself is over
 */
export function givenAt(entry: string, key: string): [string, string][] {
  const open = given.filter((g) => g.by !== key), fits = fitting(entry, open);
  const fit = fits.length > 0 ? fits : open.filter((g) => endsWithId(entry, g.id)); // "Request|41"
  for (const g of fit) if (!g.listed) g.by = key;
  return fit.map((g) => [g.id, (g.listed ? '' : '?') + g.at]);
}

function fitting(entry: string, answers: Given[]): Given[] {
  const same = answers.filter((g) => g.id === entry);
  return same.length > 0 ? same : answers.filter((g) => besideId(entry, g.id) && wasSentAs(g.asked, nameBeside(entry, g.id)));
}

/** the name is one whole value of what was sent, not the name of a field; no name = the entry is only the id */
function wasSentAs(asked: string, name: string): boolean {
  return name === '' || asked.split(JSON.stringify(name)).slice(1).some((after) => !/^\s*:/.test(after));
}

/** how many answers no kept record has used yet */
export const answersLeft = (): number => given.filter((g) => g.by === undefined).length;
