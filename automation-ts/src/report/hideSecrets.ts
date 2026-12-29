/**
 * Hides the secrets of a call: a password, key, token or one-time code in an address, a header or a body. The name stays, and
 * every other value stays letter by letter. A body that was cut in the middle is covered too.
 * This file stands in three places, the same letter by letter (but for the line below): change them together.
 */
import { DIGITS, FAILED, NEVER, ONE_CODE, PERSON, PERSON_IN_TEXT, PLAIN_CODE, type Way, amount, card, codeList, codeRule, decoded, hiddenName, keyLike, secretHeader, secretName, secretValue, sentSecret, signsInWith, tokenLike, wayOf } from './hideSecretNames';

const JSON_START = /^\s*(?:\{\s*(?:$|["'}]|[\w$.-]+\s*:)|\[\s*(?:$|["{[\]]|-?\d|(?:true|false|null)\b))/;
const TOKEN = /"[^"\\]*(?:\\[\s\S][^"\\]*)*(?:"|\\?$)|[{}[\],:]|\s+|[^\s{}[\],:"]+/g;
const TELLS = /^(?:errors?|messages?|modelstate|violations?|validation\w*)$/i;
const NAME_FIELD = /^(?:name|key|field|fieldname|id|label|header|type|title)$/i;
const VALUE_FIELD = /^(?:value|values|val|text|data|content)$/i;
const SENTENCE = /\S\s+\S+\s+\S/;
const NOTHING = /^(?:true|false|null|"")$/i;
/** an address in an address in an address ...: so deep is read, no text makes it endless */
const DEEPEST = 5;

const FORM = /^[^=&\s{[<"]+=[^&\s]*(?:&[^=&\s]+=[^&\s]*)*$/;
const FORM_IN_TEXT = '([^=&\\s{[<"/?:]{1,100}=[^&\\s]*(?:&[^=&\\s]+=[^&\\s]*)*)';
const FORM_LINE = new RegExp(`^([ \\t]*)${FORM_IN_TEXT}(?=[ \\t]*$)`, 'gm');
const FORM_WORD = new RegExp(`(?<!\\S)()(?=\\S*[&%])${FORM_IN_TEXT}(?!\\S)`, 'g');
const PART = /(content-disposition:[^\r\n]{0,200}?\bname="([^"]{1,200})"[^\r\n]*(?:\r?\n[^\r\n]+){0,5}\r?\n\r?\n)([^\r\n]+)/gi;
const KEY_BLOCK = /-----BEGIN [A-Z ]{0,40}PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]{0,40}PRIVATE KEY-----|$)/g;
const PARTS = /^--[^\r\n]+\r?\n[^\r\n]*content-disposition/i;
const JWT = /eyJ(?:[\w-]{8,}(?:\.[\w-]*){0,4}|[\w-]*\.[\w-]+\.[\w-]+)/g;
const HEADER_LINE = /^([ \t]*[\w-]{0,60}(?:cookie|authorization)[ \t]*:)(.*)$/gim;
const BEARER = /\b(Bearer)\s+(?!token\b)[\w.~+/=-]{4,}/gi;
const BASIC = /\b(Basic|Digest|Token)\s+(?=[^\s"'<]*[\d=])[\w.~+/=-]{6,}/gi;
const LINK = /https?:\/\/[^\s"'<>\\]+/gi;
const PASSWORD = 'password|passcode|pswd|pwd|كلمة المرور|كلمة السر|الرقم السري';
/** a code of these is no one-time code: "error code 4001", "رمز الموظف 48213" */
const CODE_DIGITS = new RegExp('((?:otp(?!rint)|(?<![a-z])pin(?![gnek])|passcode|password|(?<!bar|post|zip|error|status|(?:error|status|exit|order|ticket|invoice'
  + '|reference|country|area|postal|zip|employee|product|item|company|branch|department|project|job|http|request|post|response|result|reason|return|event) )'
  + 'code(?!\\\\{0,7}["\'>]|&(?:quot|#34|#39|apos);)|(?:رمز|كود)(?!.?(?:ال)?(?:موظف|طلب|فرع|قسم|منتج|خط[أا]|دولة|مدينة|حالة|شركة|مشروع|عميل|صنف|بريد))|الرقم السري|كلمة المرور|كلمة السر)'
  + '(?![^\\d٠-٩\\n]{0,25}(?:order|request|employee|ticket|invoice|reference|phone)\\b)[^\\d٠-٩\\n]{1,25})[\\d٠-٩]{4,8}(?![\\d٠-٩])', 'gi');
/** 3000 ms, after 3000, 4001 Employee not found: a number of the app's own words */
const UNIT = /^\s?(?:ms|milliseconds?|s|secs?|seconds?|mins?|minutes?|hours?|days?|characters?|digits?|letters?|attempts?|times(?! out))(?![\w٠-٩])/i;
const LIMIT = /(?:after|within|least|most|min\w*|max\w*|length|up to)[^\w٠-٩]{0,4}$/i;
const CODE_THEN = /(?:code|كود|رمز)[\s:#.-]*$/i;
const ABOUT_IT = /^\s*(?:is|was|has|هو|هي)\s/i;
/** the first words of a sentence about a secret: "Password: field is required", "The token: expired" */
const SAYS = new RegExp('^(?:is|are|was|were|must|should|has|have|can|cannot|can.t|not|no|field|required|invalid|expired|ended|too|wrong|missing|incorrect|empty|changed|please'
  + '|accept|you|your|the|this|at|contains?|needs?|does|doesn.t|did|will|may|already|mismatch|denied|rejected|مطلوبة?|يجب|غير|خطأ|منتهية|انتهت|لا|حقل)(?![\\w\\u0600-\\u06FF$@#%^&*=])', 'i');
const VALUE_AFTER = /^\S+\s+(?!\d{1,3}(?!\w))\S*\d/;
const LETTERS_ONLY = /^[A-Za-z\u0600-\u06FF\s.,'!?()-]+$/;
const WORD_IS = new RegExp(`((?:${PASSWORD}|(?:verification|security|access|login|one.time) code)\\s{1,3}(?:is|هو|هي)\\s{0,3}:?\\s{0,3})(?=[^\\s<"]*[\\d!@#$%^&*])[^\\s<"]+`, 'gi');
const WORD_NEXT = new RegExp(`((?:${PASSWORD})\\s{1,3})(?!https?:)(?=[^\\s<"',;]*\\d)(?=[^\\s<"',;]*[A-Za-z])[^\\s<"',;]{6,}`, 'gi');
const CARD = /(?<!\d)[3-6]\d{3}([ -]?)\d{4}\1\d{4}\1\d{3,4}(?!\d)/g;

/** a name and its ":" or "=", as JSON, code, a form, a log line or a page writes it: "name", \"name\", &quot;name&quot;, name */
const NAME = new RegExp('(\\\\{1,7}["\']|["\']|&(?:quot|#34|#39|apos);|(?<![\\w.[\\]-]))'
  + '((?:(?:api|access|secret|private|verification|security|login|confirmation|activation|pin|one.time) )?[\\w.[\\]-]{1,100}'
  + '|كلمة المرور|كلمة السر|الرقم السري|الرمز السري|رمز التحقق|رمز المرور)\\1(\\s{0,3}[:=]\\s{0,3})', 'gi');
const VALUE = new RegExp('(\\\\{1,7})(["\'])[\\s\\S]*?(?:(?<!\\\\)\\1\\2|$)|&(quot|#34|#39|apos);[\\s\\S]*?(?:&\\3;|$)'
  + '|"[^"\\\\]*(?:\\\\[\\s\\S][^"\\\\]*)*"?|\'[^\'\\\\]*(?:\\\\[\\s\\S][^\'\\\\]*)*\'?|[^\\s,;&"\'<>{}]+', 'y');
const QUOTE = /^(?:\\{1,7}["']|["']|&(?:quot|#34|#39|apos);)/;
const REST_OF_LINE = /[^\r\n"'<]+/y;

const FIELD_TAG = /<(?:input|meta|param|button|option|add|item|property|entry|setting|field|attribute)\b[^>]{0,4000}>?/gi;
const TAG_NAME = /\b(?:name|id|property|type|key)\s*=\s*["']?([^"'\s>]+)/gi;
const TAG_VALUE = /(\b(?:value|content)\s*=\s*)("[^"]*"?|'[^']*'?|[^\s>]+)/gi;
const USER_INFO = /^(\w+:\/\/)[^/@]+@/;
const PATH_PART = /(;([^=;/]{1,60})=)([^;/]+)/g;
const PATH_TOKEN = /token|reset|verif|activat|otp(?!rint)|passw|invit|confirm|magic/i;
/** /invitations/55 and /passwordRule/55123 are records, /confirm/482133 is a code */
const RECORDS = /^(?:delete|remove)|(?:confirmations|invitations|invites|tokens|rules?|polic(?:y|ies)|types?|templates?)$/i;

/** one { } or [ ] of a JSON */
type Frame = {
  list: boolean; base: string; key: string; atKey: boolean; secret: boolean; told: boolean;
  /** {"name": "password", "value": "x"}: the secret's name, whether a sentence beside it may stay, and where the values are */
  named: string; loose: boolean; values: [number, number][];
  /** where a plain "code" is, whether a phone or a user name is beside it, and what is said beside it */
  codes: number[]; person: boolean; says: string;
};

function frame(list: boolean, key: string, secret: boolean, told: boolean): Frame {
  return { list, base: key, key, atKey: !list, secret, told, named: '', loose: false, values: [], codes: [], person: false, says: told ? 'error:x' : '' };
}

/** a number of the app's own words behind "code": a time, a limit, the code of an error */
function ordinaryNumber(lead: string, digits: string, after: string): boolean {
  if (UNIT.test(after) || LIMIT.test(lead)) return true;
  return digits.length <= 5 && CODE_THEN.test(lead) && !ABOUT_IT.test(after) && FAILED.test(after.split('\n')[0]);
}

/** "Password: field is required", "Cookie: accept the banner": words of the app, no value */
function sentence(name: string, value: string): boolean {
  if (SAYS.test(value)) return !VALUE_AFTER.test(value);
  const least = /cookie/i.test(name) ? 2 : /authoriz/i.test(name) ? 4 : 0;
  return least > 0 && LETTERS_ONLY.test(value) && value.trim().split(/\s+/).length >= least;
}

const ESCAPED: Record<string, string> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' };
/** the words of a JSON token, also of one that was cut in the middle */
function words(token: string): string {
  if (token[0] !== '"') return token;
  try { return String(JSON.parse(token)); } catch { /* cut, or not quite JSON */ }
  return token.slice(1).replace(/\\u([\da-f]{4})|\\u[\da-f]{0,3}$|\\([\s\S])|\\$|"$/gi,
    (_all, hex?: string, c?: string) => (hex ? String.fromCharCode(parseInt(hex, 16)) : c ? ESCAPED[c] ?? c : ''));
}

/** where the { } or [ ] that starts here ends */
function closing(text: string, at: number): number {
  let depth = 0, quoted = false;
  for (let i = at; i < text.length; i++) {
    const c = text[i];
    if (c === '\\') i++;
    else if (c === '"') quoted = !quoted;
    else if (!quoted && (c === '{' || c === '[')) depth++;
    else if (!quoted && (c === '}' || c === ']') && --depth === 0) return i + 1;
  }
  return text.length;
}

export class Shown {
  private readonly hidden: string;
  private readonly own: (text: string) => string;

  /** hidden: what stands for a secret; own: hides the values that are known to be secret */
  constructor(hidden: string, own: (text: string) => string = (text) => text) {
    this.hidden = hidden;
    this.own = own;
  }

  /** a whole body, by what it is; answer: what the app sent back */
  body(raw: string, type: string, url: string, answer = false): { kind: 'json' | 'form' | 'text'; body: string } {
    const way = wayOf(url, answer);
    if (JSON_START.test(raw) || (/json/i.test(type) && /^\s*"/.test(raw))) return { kind: 'json', body: this.json(raw, way) };
    if (/multipart\//i.test(type) || PARTS.test(raw)) return { kind: 'form', body: this.parts(raw, way) };
    if (/urlencoded/i.test(type) || FORM.test(raw)) return { kind: 'form', body: this.pairs(raw, way, url) };
    return { kind: /json/i.test(type) ? 'json' : 'text', body: this.text(raw, way) };
  }

  /** plain words, a log line, a page, XML, one value of a JSON or a form */
  text(raw: string, way: Way = {}): string {
    if (JSON_START.test(raw)) return this.json(raw, way);
    const code = /code/i.test(raw) ? codeRule(way, PERSON_IN_TEXT.test(raw), raw) : NEVER;
    const form = (_all: string, start: string, pairs: string): string => start + this.pairs(pairs, way);
    const own = this.own(raw).replace(KEY_BLOCK, this.hidden).replace(PART, (all, head: string, name: string, value: string) => (sentSecret(name, value) ? head + this.hidden : all));
    const known = this.tags(own, code).replace(HEADER_LINE, (all, name: string, value: string) => (sentence(name, value.trim()) ? all : `${name} ${this.hidden}`))
      .replace(JWT, this.hidden).replace(BEARER, `$1 ${this.hidden}`).replace(BASIC, `$1 ${this.hidden}`);
    const read = (way.deep ?? 0) >= DEEPEST ? known : known.replace(LINK, (url) => this.address(url, way.deep)).replace(FORM_LINE, form).replace(FORM_WORD, form);
    return this.named(read, code)
      .replace(CODE_DIGITS, (all, lead: string, at: number, whole: string) => (ordinaryNumber(lead, all.slice(lead.length), whole.slice(at + all.length, at + all.length + 120)) ? all : lead + this.hidden))
      .replace(WORD_IS, (all, lead: string) => (SAYS.test(all.slice(lead.length)) ? all : lead + this.hidden))
      .replace(WORD_NEXT, `$1${this.hidden}`).replace(CARD, (n) => (card(n) ? this.hidden : n));
  }

  /** an address: name:password@, ;jsessionid=, /reset/<token>, ?token=, #access_token= */
  address(url: string, deep = 0): string {
    const [, before, query, hash] = /^([^?#]*)(\?[^#]*)?(#[\s\S]*)?$/.exec(url) ?? ['', url];
    const way = wayOf(url, false, deep);
    const path = this.own(before).replace(USER_INFO, `$1${this.hidden}@`).replace(JWT, this.hidden)
      .replace(PATH_PART, (all, start: string, name: string) => (hiddenName(name) ? start + this.hidden : all));
    return this.pathTokens(path) + this.query(query, before, way) + this.query(hash, '#', way);
  }

  /** one header's value, by its name */
  header(name: string, value: string): string {
    if (value && secretHeader(name, value)) return this.hidden;
    return /^(?:https?:\/)?\/\S*$/i.test(value) ? this.address(value) : this.text(value);
  }

  private query(part: string | undefined, url: string, way: Way): string {
    if (!part) return '';
    return part[0] + (part.includes('=') ? this.pairs(part.slice(1), way, url) : this.own(part.slice(1)).replace(JWT, this.hidden));
  }

  private pathTokens(path: string): string {
    const parts = path.split('/'), first = /^\w+:\/\//.test(path) ? 4 : 1;
    return parts.map((part, i) => {
      const [value] = part.split(';', 1), name = parts[i - 1] ?? '';
      const token = i >= first && value.length > 3 && PATH_TOKEN.test(name) && this.pathToken(name, value);
      return token ? this.hidden + part.slice(value.length) : part;
    }).join('/');
  }

  /** after /reset/ or /verify/: a part with a digit, or letters no word has; a record keeps its number */
  private pathToken(name: string, part: string): boolean {
    if (RECORDS.test(name) && /\d/.test(part)) return tokenLike(part);
    return /\d/.test(part) || /^[a-z]{16,}$/.test(part) || (/^[A-Za-z]{16,}$/.test(part) && part.replace(/[a-z]/g, '').length * 4 >= part.length);
  }

  /** a=1&password=x; url: where it is sent, '' when nobody knows */
  private pairs(query: string, way: Way, url = ''): string {
    const codes = signsInWith(way, url, query);
    const inside = { ...way, deep: (way.deep ?? 0) + 1 };
    return query.split('&').map((pair) => {
      const i = pair.indexOf('=');
      if (i < 0) return this.text(pair, way);
      const name = decoded(pair.slice(0, i)), value = pair.slice(i + 1), plain = decoded(value);
      if (value && sentSecret(name, plain, codes)) return `${pair.slice(0, i)}=${this.hidden}`;
      const shown = this.text(plain, inside);
      return shown === plain ? pair : `${pair.slice(0, i)}=${shown.replace(/[&#\s]/g, (c) => encodeURIComponent(c))}`;
    }).join('&');
  }

  /** the parts of a form with files: a field by its name, a file by its name and type only */
  private parts(body: string, way: Way): string {
    const edge = /^--[^\r\n]+/.exec(body)?.[0];
    if (!edge) return this.hidden;
    return body.split(edge).slice(1).filter((p) => !p.startsWith('--')).map((p) => {
      const cut = p.search(/\r?\n\r?\n/);
      const head = cut < 0 ? p : p.slice(0, cut), value = cut < 0 ? '' : p.slice(cut).trim();
      const name = /\bname="([^"]*)"/i.exec(head)?.[1] ?? '', file = /filename="([^"]*)"/i.exec(head)?.[1];
      if (file !== undefined) return `${name}: file ${this.text(file)} (${/content-type:\s*([^\r\n]+)/i.exec(head)?.[1] ?? 'unknown type'})`;
      return `${name}: ${value && sentSecret(name, value) ? this.hidden : this.text(value, way)}`;
    }).join('\n');
  }

  /** password=x, "pin": 1234, token='x', {\"password\":\"x\"}: the value after a secret's name, with its quotes kept */
  private named(text: string, code: RegExp): string {
    const names = new RegExp(NAME);
    let out = '', from = 0;
    for (let m = names.exec(text); m; m = names.exec(text)) {
      const at = names.lastIndex;
      const plainCode = !!m[1] && /^code$/i.test(m[2]), one = ONE_CODE.test(m[2]) && (!!m[1] || m[3].includes('='));
      if (!plainCode && !one && !hiddenName(m[2])) continue;
      const end = this.valueEnd(text, at, m[2], m[3]), value = text.slice(at, end), quote = QUOTE.exec(value)?.[0] ?? '';
      const bare = quote ? value.slice(quote.length, value.endsWith(quote) && value.length > quote.length ? -quote.length : undefined) : value;
      if (!bare || bare.startsWith(this.hidden) || NOTHING.test(bare) || amount(m[2], bare)) continue;
      if ((plainCode && !code.test(bare)) || (one && !DIGITS.test(bare))) continue;
      if (!quote && m[3].includes(':') && (sentence(m[2], text.slice(at, Math.max(end, at + 60))) || /unexpected\s$/i.test(text.slice(Math.max(0, m.index - 11), m.index)))) continue;
      out += text.slice(from, at) + quote + this.hidden + quote;
      from = names.lastIndex = end;
    }
    return out + text.slice(from);
  }

  private valueEnd(text: string, at: number, name: string, sign: string): number {
    if (text[at] === '{' || text[at] === '[') return closing(text, at);
    const wholeLine = /authoriz|cookie/i.test(name) && sign.includes(':') && !/["'\\&]/.test(text[at] ?? '');
    const value = wholeLine ? REST_OF_LINE : VALUE;
    value.lastIndex = at;
    return value.test(text) ? value.lastIndex : at;
  }

  /** <password>x</password>, <input name="token" value="x">, <entry key="pin">x</entry> */
  private tags(text: string, code: RegExp): string {
    if (!text.includes('<')) return text;
    const fields = text.replace(FIELD_TAG, (tag) => (this.secretTag(tag) ? tag.replace(TAG_VALUE, `$1"${this.hidden}"`) : tag));
    const open = /<([\w:.-]{1,100})(\s[^<>]{0,2000})?>/g;
    let out = '', from = 0;
    for (let m = open.exec(fields); m; m = open.exec(fields)) {
      const at = open.lastIndex, end = this.tagEnd(fields, at, m[1], m[2] ?? '', code);
      if (end <= at) continue;
      out += fields.slice(from, at) + this.hidden;
      from = open.lastIndex = end;
    }
    return out + fields.slice(from);
  }

  private secretTag(tag: string): boolean {
    return [...tag.matchAll(TAG_NAME)].some((m) => hiddenName(m[1]));
  }

  /** where the secret inside this tag ends; -1: it holds none */
  private tagEnd(text: string, at: number, tag: string, attributes: string, code: RegExp): number {
    if (/\/\s*$/.test(attributes)) return -1;
    const next = text.indexOf('<', at), end = next < 0 ? text.length : next;
    const name = tag.split(':').pop() ?? tag, inside = text.slice(at, end).trim();
    if (secretName(name) && !amount(name, inside)) {
      const close = text.indexOf(`</${tag}`, at);
      return close < 0 ? text.length : close;
    }
    const alone = next < 0 || text.startsWith(`</${tag}`, next);
    return alone && inside && (secretValue(name, inside) || (/^code$/i.test(name) && code.test(inside)) || this.secretTag(attributes.replace(/\b(?:id|type)\s*=/gi, ''))) ? end : -1;
  }

  /** token by token, so a cut body is covered and every long number and space stays as it was sent */
  private json(raw: string, way: Way): string {
    const tokens: string[] = raw.match(TOKEN) ?? [];
    const stack: Frame[] = [frame(true, '', false, false)];
    const done = new Map<number, number>();
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i], f = stack[stack.length - 1];
      if (/^\s/.test(t)) continue;
      if (t === '{' || t === '[') stack.push(this.opened(f, t === '[', i));
      else if (t === '}' || t === ']') {
        if (stack.length > 1) this.closed(stack, tokens, i, done, way);
        if (stack.length > 1 || !this.wordsFollow(tokens, i)) continue;
        tokens.push(this.text(tokens.splice(i + 1).join(''), way));
        break;
      } else if (t === ',') {
        f.atKey = !f.list;
        if (f.list) f.key = f.base;
      } else if (t === ':') {
        if (f.list && i > 0) f.key = words(tokens[i - 1]);
        f.atKey = false;
      } else if (f.atKey) f.key = words(t);
      else this.value(f, tokens, i, way);
    }
    while (stack.length > 1) this.closed(stack, tokens, tokens.length - 1, done, way);
    return tokens.join('');
  }

  /** after the JSON comes something that is not JSON: "[INFO] password: x" */
  private wordsFollow(tokens: string[], i: number): boolean {
    const next = /^\s/.test(tokens[i + 1] ?? '') ? tokens[i + 2] : tokens[i + 1];
    return next !== undefined && !/^[{}[\],]$/.test(next);
  }

  private opened(f: Frame, list: boolean, i: number): Frame {
    if (!f.list && VALUE_FIELD.test(f.key)) f.values.push([i, -1]);
    const secret = f.secret || secretName(f.key) || codeList(f.key);
    if (PERSON.test(f.key)) f.person = true;
    return frame(list, list ? f.key : '', secret, f.told || TELLS.test(f.key));
  }

  /** the end of a { } or [ ]: the values beside a secret's name are hidden, in either order; done: what is hidden already */
  private closed(stack: Frame[], tokens: string[], end: number, done: Map<number, number>, way: Way): void {
    const f = stack.pop(), around = stack[stack.length - 1].values, last = around[around.length - 1];
    if (last && last[1] < 0) last[1] = end;
    if (f?.codes.length) {
      const code = codeRule(way, f.person, f.says);
      for (const i of f.codes) if (code.test(words(tokens[i]))) tokens[i] = JSON.stringify(this.hidden);
    }
    if (!f?.named) return;
    for (const [from, to] of f.values) {
      for (let i = from; i <= (to < 0 ? end : to); i++) {
        if (from !== to && done.has(i)) i = done.get(i) ?? i;
        if (/^[\s{}[\],:]/.test(tokens[i]) || (from !== to && /^:/.test(tokens[i + 1] ?? ''))) continue;
        const value = words(tokens[i]);
        if (!NOTHING.test(tokens[i]) && !amount(f.named, value) && !(f.loose && SENTENCE.test(value))) tokens[i] = JSON.stringify(this.hidden);
      }
      if (from !== to) done.set(from, to < 0 ? end : to);
    }
  }

  private value(f: Frame, tokens: string[], i: number, way: Way): void {
    const t = tokens[i], was = words(t);
    if (!f.list && VALUE_FIELD.test(f.key)) f.values.push([i, i]);
    if (!f.list && !f.named && NAME_FIELD.test(f.key) && t[0] === '"' && hiddenName(was)) {
      const loose = /^(?:type|title)$/i.test(f.key);
      if (!loose || !SENTENCE.test(was)) { f.named = was; f.loose = loose || f.told; }
    }
    f.says += ` ${f.key}:${was.slice(0, 200)}`;
    if (PERSON.test(f.key)) f.person = true;
    if (/^code$/i.test(f.key) || (way.signIn && /code$/i.test(f.key) && !PLAIN_CODE.test(f.key))) f.codes.push(i);
    if (this.secretField(f, t, was)) tokens[i] = JSON.stringify(this.hidden);
    else {
      const now = t[0] === '"' ? this.text(was, way) : this.own(was);
      if (now !== was) tokens[i] = JSON.stringify(now);
    }
  }

  /** whether this value of this field is a secret; under "errors" a sentence about the password is the app's own words */
  private secretField(f: Frame, token: string, value: string): boolean {
    if (NOTHING.test(token) || (f.told && SENTENCE.test(value))) return false;
    if (f.secret || secretValue(f.key, value) || keyLike(f.key, value)) return true;
    return /card|^pan$/i.test(f.key) && /^\d{15,16}$/.test(value) && card(value);
  }
}
