import { ALEFS, MARKS, UNSEEN } from './letters';

/**
 * The same words as a person reads them: an alef typed bare (ا) is any alef (أ إ آ ٱ), vowel marks may be left out, and signs
 * nobody sees do not count. Nothing else: two written forms stay two (أعلام / إعلام, على / علي), so do case, spaces and digits.
 */
export const sameWords = (a: string, b: string): boolean => a === b || new RegExp(`^${pattern(a)}$`, 'u').test(b.normalize('NFC'));

/** a text holds the part, by the same rule */
export function wordsIn(part: string): (text: string) => boolean {
  const re = new RegExp(pattern(part), 'u');
  return (text) => text.includes(part) || re.test(text.normalize('NFC'));
}

/** the part for a search in the page's texts, upper and lower case and any run of spaces read as one */
export const pagePattern = (part: string): RegExp => new RegExp(pattern(part.trim()).replace(/ +/g, '\\s+'), 'iu');

const unseen = `[${UNSEEN}]*`;

function pattern(text: string): string {
  const letters = text.normalize('NFC').replace(new RegExp(`[${UNSEEN}]`, 'g'), '').match(new RegExp(`[^${MARKS}][${MARKS}]*|[${MARKS}]+`, 'gu')) ?? [];
  return unseen + letters.map((l) => {
    const [letter, ...marks] = [...l];
    const own = letter === 'ا' ? `[ا${ALEFS}]` : new RegExp(`[${ALEFS}]`).test(letter) ? `[ا${letter}]` : letter.replace(/[\\^$.*+?()[\]{}|/]/, '\\$&');
    return own + (marks.length > 0 ? `(?:${marks.join('')})?` : `[${MARKS}]*`) + unseen;
  }).join('');
}
