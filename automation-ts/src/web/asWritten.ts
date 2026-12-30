import { Page } from '@playwright/test';
import { triesFrom } from '../run/chainTries';
import { languageOf } from './signin/languageGuard';
import { APP, LETTERS, pageWords } from './signin/otherLanguage';
import { languageNotes } from './signin/roundLanguage';

const lettersOf = (word: string): RegExp | undefined => Object.values(LETTERS).find((l) => word.match(l));
/** one word, however it is typed */
const plain = (word: string): string => word.normalize('NFKC').replace(/\p{Cf}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();
const runs = (word: string): string[] => plain(word).match(/\p{Script=Latin}+|\p{N}+|[^\p{Script=Latin}\P{L}]+/gu) ?? [];
/** what only the first of two words has: a name in both ("PDF report" and its other word with "PDF" in it) tells no language */
const ownOf = (word: string, other: string): string => runs(word).filter((r) => !runs(other).includes(r)).join(' ');
const count = (text: string, letters: RegExp): number => text.match(letters)?.length ?? 0;

/**
 * A word the app shows, as the test writes it: on a page in the app's other language 'معتمد' is given back as 'Approved'.
 * words = [the word of the test, the same word in the other language], one pair for each word. Every other text comes back as
 * it is shown, and so does the other language's word on a page of the first one, so a check of it can fail as always. The page's
 * own waits for a text (textBecomes ...) know these words too, so they do not wait to the end.
 *   return asWritten(this.page, await this.textOf(this.statusCell, 10), [['Approved', 'معتمد'], ['Rejected', 'مرفوض']]);
 */
export async function asWritten(page: Page, shown: string, words: readonly (readonly [string, string])[]): Promise<string> {
  for (const [word, other] of words) {
    const own = lettersOf(ownOf(word, other)), its = lettersOf(ownOf(other, word));
    if (!own || !its || own === its) throw new Error(`"${word}" and "${other}" are not one word in two languages`);
    for (const [one, same] of [[word, other], [other, word]]) {
      const others = words.flatMap(([a, b]) => (plain(a) === plain(one) ? [b] : plain(b) === plain(one) ? [a] : []));
      if (others.some((w) => plain(w) !== plain(same))) throw new Error(`"${one}" stands for two words`); // else a wrong status reads as the right one
    }
  }
  keepWords(words);
  const found = words.find(([, other]) => other === shown.trim());
  if (!found) return shown;
  const round = languageOf(page), [word, other] = [ownOf(found[0], found[1]), ownOf(found[1], found[0])];
  if (round) return other.match(LETTERS[round]) ? found[0] : shown; // names of the other language on the page do not count
  const text = (await pageWords(page)).join(' ');
  return count(text, lettersOf(other) as RegExp) > count(text, lettersOf(word) as RegExp) ? found[0] : shown;
}

let kept = '';
/** a proof run keeps the words of its first rounds for the waits of the one in the other language */
function keepWords(words: readonly (readonly [string, string])[]): void {
  if (triesFrom(process.env) < 2 || kept.includes(JSON.stringify(words))) return;
  kept += JSON.stringify(words);
  const had = languageNotes.of(APP).pairs ?? [];
  const fresh = words.filter(([a, b]) => !had.some(([x, y]) => x === a && y === b)).map(([a, b]): [string, string] => [a, b]);
  if (fresh.length) languageNotes.add(APP, { pairs: [...had, ...fresh] });
}

/** true = the text is that word in the language the page is seen in: a wait for `want` is over. What the page shows is still given back as it is */
export function itsWord(page: Page, want: string): (shown: string) => boolean {
  const round = languageOf(page);
  const its = round ? (languageNotes.of(APP).pairs ?? []).filter(([word, other]) => plain(word) === plain(want) && ownOf(other, word).match(LETTERS[round])).map(([, other]) => other) : [];
  return (shown) => its.includes(shown.trim());
}
