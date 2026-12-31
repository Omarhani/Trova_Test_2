import { plain } from '../../core/plainWords';
import { checkLine } from '../../report/checks';
import { readAnswer } from './answerCheck';
import { HttpAnswer, json } from './http';

/**
 * The app must say no, for the reason the case names: its own words are in the answer. A call the app took, a crash of the
 * app (HTTP 5xx) or a no for another reason (signed out, no such address) is no proof of the rule.
 */
export function checkRefused(what: string, answer: HttpAnswer, words: string): void {
  if (!words.trim()) throw new Error(`"${what}" needs the words the app answers with - without them any refusal would do`);
  const said = texts(json(answer)).join(' - ');
  const refused = readAnswer(answer.status, answer.text, [{ field: 'ANSWER', rule: 'IS_NOT', value: 'Success' }]).passed;
  const ok = refused && answer.status < 500 && plain(said).includes(plain(words));
  const came = refused ? `HTTP ${answer.status}${said ? ` - ${said.slice(0, 200)}` : ''}` : 'the app took it';
  checkLine(ok ? `${what} is refused: "${words}"` : `Expected: ${what} is refused with "${words}" / Actual: ${came}`, ok);
}

/** every text of the answer, as people read it (an API may write Arabic letters as codes) */
function texts(v: unknown): string[] {
  return typeof v === 'string' ? [v] : v !== null && typeof v === 'object' ? Object.values(v).flatMap(texts) : [];
}
