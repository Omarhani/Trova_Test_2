import { ALEFS, MARKS, UNSEEN } from './letters';

// Beside listSearch.ts, not in it: a project may keep its own older text of that file, and it has no plain()

/** a list's own text with single spaces */
export const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();

const LEFT_OUT = new RegExp(`[${UNSEEN}${MARKS}]`, 'g'), ANY_ALEF = new RegExp(`[${ALEFS}]`, 'g');

/** one form of a text: lower case, the Arabic letters writers mix up read as one, no vowel marks, Arabic digits as 0-9 */
export const plain = (t: string): string => oneLine(t.normalize('NFKC').replace(LEFT_OUT, '')
  .replace(ANY_ALEF, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))).toLowerCase();
