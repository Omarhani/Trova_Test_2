import * as path from 'node:path';
import { Shown } from './hideSecrets';
import { hiddenName, signsIn } from './hideSecretNames';

/**
 * What a run started for its own screen says of a call: every password, key, token and one-time code is hidden before it
 * leaves this computer. What the screen's server needs to see whether each record the run made is gone stays: the
 * numbers of records and sessions, the names the run typed, an access key that is itself the record.
 * Held to live-line.json.
 */
const shown = new Shown('***');
const ID = '[\\da-f]{8}-(?:[\\da-f]{4}-){3}[\\da-f]{12}';
/** the number of a record in a path: a guid, 24 characters, a number */
const PLAIN = `(?:${ID}|[\\da-f]{24}|\\d{4,19})(?=[/?#;]|$)`;
/** between a name and its value, in JSON, a form or an address */
const IS = '(?=\\\\{0,3}["\']?\\s{0,3}[:=]\\s{0,3}\\\\{0,3}["\']?';
/** SessionIds[0], and what stands behind a name: one id, or a list of ids with nothing else in it */
const IDS = `(?:\\[\\d{0,3}\\]|%5B\\d{0,3}%5D)?${IS}(?:[\\w-]{1,40}(?![\\w.+/~%-])|\\[(?=[\\w\\s,"'\\\\-]{0,16000}(?:\\]|$))(?![^\\]]{0,16000}[\\w-]{41})))`;
const ADDRESS_SECRET = /((?:token|password|verificationcode|[?&]otp|[?&]pin)=)[^&]*/gi;
const BODY_SECRET = /("(?:[a-z_]*(?:password|token|verificationcode|secret)[a-z_]*|otp[a-z_]*|pin|pincode)"\s*:\s*)("[^"\\]*(?:\\[\s\S][^"\\]*)*"|\d+)/gi;
const RECORD_ID = new RegExp(`(?<![\\w-])[\\w-]{0,50}(?:session|cookie|key|code|otp|pin|token|credential)[_-]?ids?${IDS}`, 'gi');
/** PasswordRuleId: a name that only reads like a secret; the id of a reset or a link may be its key, and passwordResetGuid is no id */
const NAMED_ID = new RegExp(`(?<![\\w-])(?![\\w-]{0,70}(?:[Rr]eset|RESET|[Mm]agic|[Ll]ink)[_-]?[Ii][Dd]s?(?![\\w-]))`
  + `[\\w-]{0,70}(?:[a-z\\d]I[dD]s?|[_-](?:id|Id|ID)s?)${IDS}`, 'g');
const HOLDER = /(?<=")\w{0,50}(?:session|key|token|credential|cookie)s?(?="\s*:\s*\[?\s*\{(?![^{}]{0,2000}"value"\s*:)[^{}]{0,2000}"id"\s*:)/gi;
const KEY_PAGE = /keys?(?:[/?#]|$)/i;
const ACCESS_KEY = new RegExp(`(?<![\\w-])(?:access[_-]?)?key${IS}${ID}(?![\\w-]))`, 'gi');
const RECORD_CODE = /(?<=")code(?="\s*:\s*"(?!otp|pin)[a-z]{2,8}[-_]?\d{2,10}")/gi;
const RECORD_PATH = new RegExp('(?<=/(?:(?:delete|remove)[^/?#]{0,60}|[^/?#]{0,60}(?:confirmations|invitations|invites|tokens|rules?|polic(?:y|ies)|types?|templates?))/)'
  + PLAIN, 'gi');
/** in a delete: the record behind any kind (/Invitation/5512), but not what stands behind reset-password, verify or otp */
const DELETED = new RegExp('(?<=/(?!(?:(?:reset|verify|confirm(?!ation)|activate|magic)(?![^/?#]{0,60}(?:reasons?|rules?|types?|templates?|polic(?:y|ies))/)[^/?#]{0,60}'
  + '|[^/?#]{0,60}(?:reset|verify|confirm|activate|otps?|password|passcode|code|link|(?:password|verification|activation|confirmation|invit\\w{0,8}|login)[_-]?token))/)[^/?#]{1,60}/)' + PLAIN, 'gi');
const DELETES = /\/(?:delete|remove)[^/?#]*(?:[/?#]|$)/i;
const NAME = /(?:"(?:\w{0,40}name(?:ar|en)?|title)"\s*:\s*"|[?&]name=)([^"\\<:=&#]{6,100})(?=["&#]|$)/gi;
/** words with a space or a dash between them; "password is x" is no name, and neither is a token or the number of a card */
const A_NAME = /^(?!eyJ)(?!.*\s(?:is|هو|هي)\s)(?!.*(?:\d[ -]?){13})\p{L}.*(?:[ _+-]|%20)/iu;
/** "Shift code 1001", "error code - Expected: 4001"; "your code is 4821" is a one-time code */
const ORDINARY_CODE = /(?<!(?:your|the|one.time|login|access|security|verification|confirmation|activation|reset|sms|sign.in)\s)\bcode\b(?!\s+is\b)(?=[^\w\n]{1,3}(?:(?:expected|actual)\W{1,4})?\d{4,5}(?!\d))/gi;
/** a number in a name or a word; letters in a path, where a digit behind /Invitation/ is hidden */
const PLACE = /Zqv(\d+|[a-j]+)(?:loginid)?/g;

/** the names this run typed that read like a secret ("Door Pin 4821"): the search after a delete says them again */
const typed = new Set<string>();

/** the run was started for its own screen: its pictures go to .../platform-run-12 */
export const ownScreen = (): boolean => path.basename(process.env.TROVA_LIVE_DIR?.trim() ?? '').startsWith('platform-run-');

/** hides a text with what must stay out of the way: each part that stays is changed for a plain word, and back */
function hiding(text: string, hide: (text: string) => string, ...stays: RegExp[]): string {
  const kept: string[] = [];
  const put = (part: string): string => `Zqv${kept.push(part) - 1}`;
  let safe = text;
  for (const name of typed) if (safe.includes(name)) safe = safe.split(name).join(put(name));
  // before "=" the word still reads as the name of a sign-in, so a code beside a session in a form is hidden
  for (const part of stays) {
    safe = safe.replace(part, (all: string, ...at: unknown[]) => {
      if (part === NAMED_ID && !hiddenName(all)) return all;
      if (part === RECORD_PATH || part === DELETED) return put(all).replace(/\d/g, (d) => 'abcdefghij'[Number(d)]);
      return put(all) + (safe[(at[0] as number) + all.length] === '=' ? 'loginid' : '');
    });
  }
  return hide(safe).replace(PLACE, (all, i: string) => kept[Number(i.replace(/[a-j]/g, (c) => String('abcdefghij'.indexOf(c))))] ?? all);
}

function learnNames(text: string): void {
  for (const [, name] of text.matchAll(NAME)) if (typed.size < 200 && A_NAME.test(name) && shown.text(name) !== name) typed.add(name);
}

/** method: of the call, when it is one; a delete must name the record it deletes */
export function ownAddress(url: string, method = ''): string {
  learnNames(url);
  const deletes = /^delete$/i.test(method) || DELETES.test(url);
  const stays = [RECORD_ID, NAMED_ID, RECORD_PATH, ...(deletes ? [DELETED] : []), ...(KEY_PAGE.test(url) ? [ACCESS_KEY] : [])];
  return hiding(url.replace(ADDRESS_SECRET, '$1***'), (t) => shown.address(t), ...stays);
}

/** the whole body in, at most so many characters of it read; unread: how many were not */
export function ownBody(text: string, url: string, answer: boolean, most: number): { body: string; unread: number } {
  const known = text.replace(BODY_SECRET, '$1"***"'), read = known.slice(0, most);
  learnNames(read);
  const stays = [RECORD_ID, NAMED_ID, HOLDER, ...(KEY_PAGE.test(url) ? [ACCESS_KEY] : []), ...(signsIn(url) ? [] : [RECORD_CODE])];
  return { body: hiding(read, (t) => shown.body(t, '', url, answer).body, ...stays), unread: known.length - read.length };
}

/** plain words: the app's message, the line of a check, why a test failed */
export function ownWords(text: string): string {
  return hiding(text, (t) => shown.text(t), RECORD_ID, ORDINARY_CODE);
}
