/**
 * Does the app's answer say no, although it came with HTTP 2xx? By the names an app uses for it (Success, Status, Result,
 * Errors ...), at the top and in every answer inside it; a record's own Status or Errors field is data, never a no.
 */
const ERROR = '(has|is)?errors?|errorcode|error(message|msg|s?list)|validationerrors|modelstate|exception';
const full = (pattern: string): RegExp => new RegExp(`^(?:${pattern})$`, 'i');
const SUCCESS = full('success|succeed|succeeded|successful|ok|valid|saved|updated|issuccess|issucceed|issucceeded|issuccessful|isok|isvalid');
const STATE = full('status|result|type|messagetype|code|statuscode');
const ERRORS = full(ERROR);
const ENVELOPE = full(`messages?|msg|title|details?|description|data|value|(request|trace|correlation)id|${ERROR}`);
const NOTHING = full('|0+|2[0-9]{2}|false|null|none|ok|success.*|no errors?\\b.*|لا (يوجد|توجد) .*');
const FAILED = full('error|fail|failed|failure|invalid|unsuccessful');
const NO = full('false|0|no|n');
const EMPTY_ID = full('|0+(\\.0+)?|0{8}-0{4}-0{4}-0{4}-0{12}');

const plain = (field: string): string => field.replace(/[^A-Za-z]/g, '').toLowerCase();
const text = (v: unknown): string => (v === null || typeof v === 'object' ? '' : String(v).trim());
const group = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

export function saysNo(answer: unknown, top = true): boolean {
  if (!group(answer)) return false;
  const fields = Object.entries(answer).map(([k, v]) => [plain(k), v] as const);
  const record = fields.some(([name, v]) => idName(name) && !EMPTY_ID.test(text(v)));
  if (record && !top) return false;
  const envelope = fields.every(([name]) => SUCCESS.test(name) || STATE.test(name) || ENVELOPE.test(name));
  const states = top ? !record : envelope;
  return fields.some(([name, v]) => {
    if (name.endsWith('valid') && !envelope) return false; // a plan that is not valid was still saved
    return (SUCCESS.test(name) && (NO.test(text(v)) || FAILED.test(text(v)))) || (ERRORS.test(name) && says(v))
      || (states && STATE.test(name) && badState(name, text(v))) || saysNo(v, false);
  });
}

/** a field that names a record's id; the id of the request itself is none */
function idName(name: string): boolean {
  return (name === 'id' || (name.endsWith('id') && !name.endsWith('paid'))) && !/valid$|^(request|trace|correlation)id$/.test(name);
}

function badState(name: string, value: string): boolean {
  return FAILED.test(value) || /^false$/i.test(value) || (name === 'result' && value === '0')
    || (!name.endsWith('type') && name !== 'result' && /^[45]\d{2}$/.test(value));
}

/** the error field holds one: a text, a number or true, also inside a list or a group */
function says(v: unknown): boolean {
  return v !== null && typeof v === 'object' ? Object.values(v).some(says) : !NOTHING.test(text(v));
}
