import { Json } from '../../run/runDataFile';

/** a name of a language setting; a place on a map (lng with a number) and agriculture are none */
export const NAMED = /lang|locale|lng|i18n|(?<!agri)culture/i;
/** the same inside a value or a text: a word of its own, so Langley is none */
const SETTING = /(?<!\p{L})(languages?|langs?|locales?|lng|i18n|cultures?)(?!\p{L})/iu;
const COUNTRY = /countr|nation/i;
/** the content type of a file that is no text */
export const FILE = /^(image|audio|video)\/|^application\/pdf\b/i;

/** a language as it is written: its code (in small letters, or with a country), its name in English and in itself */
function spoken(value: string, codes: string[]): boolean {
  const v = value.trim().replace(/^"(.*)"$/, '$1');
  return codes.some((c) => new RegExp(`^(${c}|${c}([-_][A-Za-z]{2,4})+)$`).test(v)
    || ['en', c].some((l) => new Intl.DisplayNames([l], { type: 'language' }).of(c)?.toLowerCase() === v.toLowerCase()));
}

/**
 * true = this call of the app names a language, whatever way: a setting by its name (also when its value is a number), a language
 * by its code or name, in the address or in the body. A read names none; a country code alone ("AR") is none.
 */
export function namesLanguage(method: string, address: string, body: string | null, codes: string[]): boolean {
  if (/^(GET|HEAD|OPTIONS)$/i.test(method)) return false;
  const text = (v: string): boolean => SETTING.test(v.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').replace(/[_\d]/g, ' ')) || spoken(v, codes);
  const key = (k: string, v: unknown): boolean => NAMED.test(k) && !(/^lng$/i.test(k) && v !== '' && !isNaN(Number(v)));
  const pairs = (all: Iterable<[string, string]>): boolean => [...all].some(([k, v]) => key(k, v) || !COUNTRY.test(k) && text(v));
  const inside = (v: Json): boolean => {
    if (typeof v === 'string') return text(v);
    if (Array.isArray(v)) return v.some(inside);
    return !!v && typeof v === 'object' && Object.entries(v).some(([k, x]) => key(k, x) || !COUNTRY.test(k) && inside(x as Json));
  };
  const url = new URL(address);
  if (url.pathname.split('/').some((p) => text(plain(p))) || pairs(url.searchParams)) return true;
  if (!body) return false;
  const parts = formParts(body);
  if (parts) return parts.some(({ name, value, file }) => key(name, value) || !file && !COUNTRY.test(name) && namesLanguage(method, url.origin, value, codes));
  try {
    return inside(JSON.parse(body) as Json);
  } catch {
    return /^[\w.%[\]-]+=[^\r\n]*$/.test(body) ? pairs(new URLSearchParams(body)) : text(body);
  }
}

/** bytes no text has */
const NO_TEXT = /[\0-\x08\x0e-\x1a\ufffd]/;

/** the fields of a form that may carry files; undefined = the body is no such form. What a file holds is not looked at */
function formParts(body: string): { name: string; value: string; file: boolean }[] | undefined {
  const mark = /^--[^\r\n]{1,200}(?=\r\n)/.exec(body)?.[0];
  if (!mark) return undefined;
  return body.split(mark).slice(1, -1).map((part) => {
    const end = part.indexOf('\r\n\r\n'), head = part.slice(0, end);
    const value = part.slice(end + 4).replace(/\r\n$/, ''), type = /^content-type:\s*(.*)$/im.exec(head)?.[1] ?? '';
    const data = /json/i.test(type) || /;\s*filename="blob"/i.test(head) && !FILE.test(type) && !NO_TEXT.test(value); // the app's own data sent as a "blob" is a field, a photo it made smaller is none
    return { name: /;\s*name="([^"]*)"/i.exec(head)?.[1] ?? '', value, file: /;\s*filename\*?=/i.test(head) && !data };
  });
}

function plain(part: string): string {
  try { return decodeURIComponent(part); } catch { return part; }
}
