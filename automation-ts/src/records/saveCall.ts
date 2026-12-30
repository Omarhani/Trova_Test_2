import { saysNo } from '../api/client/saysNo';
import { serverSaid, wordsOf } from '../report/networkEvents';
import { SaveCall, valuesOf } from '../report/savedAnswers';

/** save = it keeps something; maybe = nobody can tell; other = it only reads, or the page sends it by itself */
export type CallKind = 'save' | 'maybe' | 'other';

const pathOf = (url: string): string => url.replace(/^\w+:\/\/[^/]+|[?#].*$/g, '');
const words = (part: string): string[] => part.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^\p{L}\d]+/u).filter(Boolean);
const any = (list: string): RegExp => new RegExp(`^(?:${list})$`);
const READS = any('get|search|list|find|filter|query|lookup|fetch|download|read|count|export|load|validate|check|is|has|exists');
const SAVES = any('add|create|new|insert|register|save|store|upsert|edit|update|modify|change|set|toggle|delete|remove|approve|reject|submit|cancel|send|publish|(?:de)?activate|enable|disable|assign|upload|archive|restore|close|confirm|complete|checkin|checkout');
/** what a page sends by itself */
const BY_ITSELF = any('track|tracking|tracker|analytics|telemetry|metrics|heartbeat|beacon|ping|audit|logs?|collect|presence|negotiate|refresh|token');
/** what a page often sends beside a save */
const BESIDE = any('notifications?|push|devices?|sessions?|activity|activities|events?');
const CHECKS_IN = /^check (?:in|out)$/;
const AN_ID = /^(?:\d+|[0-9a-f-]{16,})$/i;
const SHORTEST = 3;

/** GraphQL sends reads and changes to one address: its own word tells them apart */
function graphKind(body: string): CallKind | undefined {
  const own = /"query"\s*:\s*"(?:\\[nrt]|\s)*(mutation\b|query\b|\{)/.exec(body)?.[1];
  return own === undefined ? undefined : own === 'mutation' ? 'save' : 'other';
}

/** a delete names its record by an id: it carries nothing that was typed */
export const deletes = (c: SaveCall): boolean => /^DELETE$/i.test(c.method) || words(pathOf(c.url)).some((w) => /^(?:delete|remove)$/.test(w));

/** a value the test typed or chose is in its body */
export const holds = (c: SaveCall, typed: ReadonlySet<string>): boolean => valuesOf(c.body ?? '').some((v) => v.length >= SHORTEST && typed.has(v));

export function kindOfCall(c: SaveCall, typed: ReadonlySet<string>): CallKind {
  if (/^(?:GET|HEAD|OPTIONS)$/i.test(c.method)) return 'other';
  if (c.page) return 'save';
  const body = c.body ?? '', graph = graphKind(body);
  if (graph) return graph;
  const parts = pathOf(c.url).split('/').filter((p) => p && !AN_ID.test(p));
  const last = words(parts[parts.length - 1] ?? ''), all = parts.flatMap(words), post = /^POST$/i.test(c.method), checksIn = CHECKS_IN.test(last.join(' '));
  if (post && READS.test(last[0] ?? '') && !checksIn) return 'other';
  const says = checksIn || last.some((w) => SAVES.test(w)), typedIn = holds(c, typed);
  if (all.some((w) => BY_ITSELF.test(w))) return says || typedIn ? 'maybe' : 'other';
  if (says || !post) return typedIn || !c.usual && !all.some((w) => BESIDE.test(w)) ? 'save' : 'maybe';
  if (c.usual) return typedIn ? 'maybe' : 'other';
  return typedIn && !READS.test(last[last.length - 1] ?? '') ? 'save' : 'maybe';
}

/** the app's answer to one call: yes, no with its words, unclear (it came and does not tell), or none yet */
export type Said = { said: 'yes' | 'unclear' | 'waits' } | { said: 'no'; words: string };

const SIGN_IN = /log-?in|sign-?in|\bauth/i;

export function answerOf(c: SaveCall): Said {
  const { status, answer = '' } = c;
  if (status === undefined || status === 307 || status === 308) return { said: 'waits' }; // 307 / 308: the same call goes on to another address
  if (status === 0) return /ERR_ABORTED|cancell?ed/i.test(c.error ?? '') ? { said: 'unclear' } : { said: 'no', words: 'no answer' }; // aborted: cut off because the page or the app went on
  const message = wordsOf(serverSaid(answer).msg).replace(/\s+/g, ' ').slice(0, 300);
  if (status >= 400) return { said: 'no', words: `refused: ${message || `error ${status}`}` };
  if (status >= 300) return { said: SIGN_IN.test(c.to ?? '') || pathOf(c.to ?? '') === pathOf(c.url) ? 'unclear' : 'yes' };
  if (c.page || c.unread || /^\s*</.test(answer)) return { said: 'unclear' };
  let json: unknown;
  try { json = JSON.parse(answer); } catch { json = answer.trim().toLowerCase() === 'false' ? false : undefined; }
  return json === false || saysNo(json) ? { said: 'no', words: message ? `refused: ${message}` : 'refused' } : { said: 'yes' };
}
