/**
 * Which names and values are a secret: a password, key, token or one-time code; a count, a date, the code of an error or of a record is none.
 * This file and the one that uses it stand in three places, the same letter by letter: change them together.
 */
const SECRET = new RegExp('pass(?!eng|ing|age|ive|ed)|pwd|pswd|(?:^|[_.-])pw$|secret(?!ar)|token|otp(?!rint)|^pin(?![gnek])|pin$'
  + '|pin[ _-]?(?:code|number|no$)|authoriz|cookie|session(?!s$|.?(?:name|title|type|count|date|day|start|end|status|topic|number|location|time(?!out)))|credential|signature|csrf|xsrf|jwt|bearer|cvv|cvc|captcha|nonce'
  + '|(?:^|[^a-z])one.?time|access.?key|(?:api|access|secret|private|encryption|client).?keys?$|.key$|(?:^|[_-])auth$'
  + '|(?:^|[_-])si[dg]$|saml|assertion|كلمة.?(?:ال)?(?:مرور|سر)|الرقم.?السري|رمز(?!.?(?:ال)?(?:موظف|طلب|فرع|قسم|منتج|خط[أا]|دولة|مدينة|حالة|شركة|مشروع|عميل|صنف|بريد))', 'i');
const CODE = /(?:verif|activat|sms|auth|access|security|confirm|reset|invit|login|sign.?in|mfa|2fa|recovery|backup).{0,12}code|code.?(?:verifier|challenge)/i;
const HEADER = /auth|cookie|token|secret|key|session|pass|pwd|signature|csrf|xsrf|jwt|otp|credential|nonce|(?:^|-)si[dg]$/i;
const OPEN_HEADER = /^(?::|access-control-|(?:www|proxy)-authenticate$)/i;
const SIGN_IN_PATH = /log-?(?:in|on)|sign-?in|auth(?!or(?!i[sz]))|token|otp(?!r(?!e[qs]))|verif|passw|session|activat|mfa|2fa|(?<!p)reset|confirm|sms/i;
/** a name that counts or limits: passwordMinLength, tokenTTL, sessionTimeout; accountPin and expiredPassword do not */
const AMOUNT = /\b(?:min|max|count|ttl|limit|attempts?|retries|timeout|minutes|seconds|hours|age|total|tokens)\b|expir|length|days/i;
/** passwordChangedAt, tokenDate */
const WHEN = /\b(?:at|date|changed?|updated|created)\b/i;
const SECRET_LAST = /(?:pass\w*|pwd|pin|token|otp|secret|code|key)$/i;
/** "secretQuestions": 3 counts them */
const MORE = /[a-rt-z]s$/;
/** what most one-time codes look like: hidden as "code" of any form or address */
const SIX_DIGITS = /^\d{6}$/;
const NUMBER_OR_DATE = /^(?:-?\d+(?:\.\d+)?|\d{4}-\d\d-\d\d(?:[T ][\d:.+Z-]*)?)$/;
export const PLAIN_CODE = /(?:status|error|country|currency|language|response|result|postal|zip|area|employee|emp|department|dept|branch|company|project|product|item|city|job|shift).?code$/i;
export const ONE_CODE = /^(?:verify|verification|activation|confirmation)$/i;
export const DIGITS = /^[\d٠-٩]{4,8}$/;
/** the number of a record (sessionId 55) and the name of a shift ("session": "Morning") are no secret */
const RECORD_NAME = /[a-z]I[dD]$|[_-]id$/;
const SESSION_NAME = /^(?:[A-Z][a-z]{2,11}|[\u0600-\u06FF ]{3,30})$/;
/** where a sign-in comes back to: the first page, /callback */
const RETURN_PATH = /^(?:\w+:\/\/[^/?#]*)?\/?(?:[?#]|$)|^[^?#]*(?:callback|redirect|oidc|\/(?:sso|connect)(?![a-z]))|^[^?]*#/i;
const SIGN_IN_FIELD = /(?:^|&)(?:state|grant\w*|scope|nonce|iss|client_?id|redirect\w*)=/i;
export const PERSON = /phone|mobile|msisdn|e-?mail|user.?name|login.?(?:name|id)|^(?:user|login|identifier)$|الجوال|الهاتف|البريد|اسم المستخدم/i;
export const PERSON_IN_TEXT = /[<"'](?:[\w.-]{0,30}(?:phone|mobile|msisdn|e-?mail)|user.?name|login.?(?:name|id)|user|login|identifier)["'>]/i;
/** the app says that something went wrong */
const FAILS = 'wrong|invalid|incorrect|not (?:found|allowed|right|valid|active)|denied|failed|failure|rejected|already|missing|unknown|locked|disabled'
  + '|inactive|unauthori[sz]ed|forbidden|expired|غير|خطأ|منتهي|مطلوب';
export const FAILED = new RegExp(FAILS, 'i');
/** beside these an answer's "code" is the code of an error or of a record */
const ORDINARY = new RegExp(`${FAILS}|\\berror\\w*:(?!null\\b|false\\b)[^\\s<"]|\\b(?:success|ok|status|valid|succeeded|issuccess)\\w*:false|\\bstatus\\w*:[45]\\d\\d|\\b(?:name|title)(?:ar|en)?["'>:]`, 'i');
/** what the value of a plain "code" must look like to be hidden: never; anything but a short number; with a digit in it; as a typed code */
export const NEVER = /(?!)/;
const NOT_SHORT = /^(?!\+?\d{0,3}$)/;
const WITH_DIGIT = /^(?!\+?\d{0,3}$)(?![A-Z]+_)(?=.*[\d٠-٩])/;
const TYPED_CODE = /^(?=.*[\d٠-٩])[\w٠-٩-]{4,12}$/;
const LONG_KEY = /^(?=.*\d)[\w.~+/=-]{16,}$/;
const MIXED_KEY = /^(?=.*\d[\w.~+/=-]*[A-Za-z])(?=.*[a-z])(?=.*[A-Z])[\w.~+/=-]{6,}$/;

/** where a text comes from: a call that signs in, the answer of a call (else it was sent, or nobody knows); deep: how many forms and addresses it stands in */
export type Way = { signIn?: boolean; answer?: boolean; deep?: number };

/** a name whose value is a password, key, token or the like; user[pin] and login.pin go by their last part */
export function secretName(name: string): boolean {
  return SECRET.test(name) || SECRET.test(lastPart(name));
}
export const lastPart = (name: string): string => name.replace(/\]+$/, '').split(/[.[?]/).pop() ?? name;
/** a name whose value is hidden: a secret, or a one-time code */
export const hiddenName = (name: string): boolean => secretName(name) || CODE.test(name);

/** a name that holds one or more one-time codes: verificationCodes */
export const codeList = (name: string): boolean => CODE.test(name) && /codes?$/i.test(name);
/** the address of a call that signs in, verifies, confirms or resets */
export const signsIn = (url: string): boolean => SIGN_IN_PATH.test(url.split(/[?#]/)[0].replace(/^\w+:\/\/[^/]*/, ''));
export const secretHeader = (name: string, value: string): boolean => !OPEN_HEADER.test(name) && (HEADER.test(name) || hiddenName(name)) && !amount(name, value);

/** a count, a limit or a date of a secret is no secret */
export function amount(name: string, value: string): boolean {
  if (MORE.test(lastPart(name)) && /^\d{1,3}$/.test(value)) return true;
  if (/^sessions?$/i.test(lastPart(name)) && SESSION_NAME.test(value)) return true;
  if (RECORD_NAME.test(name) && /^\d{1,7}$/.test(value)) return true;
  if (!NUMBER_OR_DATE.test(value)) return false;
  const words = name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2').replace(/[^A-Za-z]+/g, ' ').trim();
  return (AMOUNT.test(words) || (value.includes('-', 1) && WHEN.test(words))) && !SECRET_LAST.test(words);
}
/** "key" and "access" are plain words: only a value that looks like a key is hidden */
export function keyLike(name: string, value: string, inAddress = false): boolean {
  if (/^key$/i.test(name) && !inAddress) return LONG_KEY.test(value);
  return /^(?:keys?|access|refresh|sessions)$/i.test(name) && (LONG_KEY.test(value) || MIXED_KEY.test(value));
}
/** Zx81made22 looks like a token, 55123 and INV-2031 like the number of a record */
export const tokenLike = (part: string): boolean => LONG_KEY.test(part) || MIXED_KEY.test(part) || /^(?:\d{10,}|(?=.*[a-z])[\w-]{8,})$/.test(part);
const oneCode = (name: string, value: string): boolean => ONE_CODE.test(name) && DIGITS.test(value);
export const secretValue = (name: string, value: string): boolean => (hiddenName(name) ? !amount(name, value) : oneCode(name, value));

/** a plain "code" is a one-time code where it signs in, or beside a phone, an e-mail or a user name in what was sent */
export function codeRule(way: Way, person: boolean, says: string): RegExp {
  if (way.answer) return way.signIn && !ORDINARY.test(says) ? WITH_DIGIT : NEVER;
  return way.signIn ? NOT_SHORT : person ? TYPED_CODE : NEVER;
}

/** a field of a form or an address; codes: a plain "code" in it is the one-time code of a sign-in */
export function sentSecret(name: string, value: string, codes = true): boolean {
  const last = lastPart(name);
  return secretValue(name, value) || oneCode(last, value) || keyLike(last, value, true)
    || (/^code$/i.test(last) && (codes || SIX_DIGITS.test(value) || keyLike('access', value, true)));
}

/** a form or a query that signs in: by its address, or by what is sent beside the code (a phone, a token, the state of a sign-in return) */
export function signsInWith(way: Way, url: string, query: string): boolean {
  return !!way.signIn || RETURN_PATH.test(url) || SIGN_IN_FIELD.test(query)
    || [...query.matchAll(/(?:^|&)([^=&]+)=/g)].map((m) => decoded(m[1])).some((name) => PERSON.test(lastPart(name)) || hiddenName(name));
}
export function decoded(value: string): string {
  try { return decodeURIComponent(value.replace(/\+/g, ' ')); } catch { return value; }
}

export const wayOf = (url: string, answer = false, deep = 0): Way => ({ signIn: signsIn(url), answer, deep });

/** 15-16 digits that are a real card number (the check digit fits); a time or an id stays */
export function card(text: string): boolean {
  const digits = text.replace(/\D/g, '');
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    const n = Number(digits[digits.length - 1 - i]) * (i % 2 ? 2 : 1);
    sum += n > 9 ? n - 9 : n;
  }
  return sum % 10 === 0;
}
