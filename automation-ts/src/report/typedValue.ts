import { hiddenValues } from '../run/hiddenValues';
import { savedAnswers } from './savedAnswers';
import { plainLoginValue } from './savedSecrets';
import { MASK, secretField, SecretValues, secretValues } from './secretValues';

/** what a Type / Select step carries: the value, or *** with the secret's reference; secret false = surely plain though its name says "code" */
export type ValueFields = { v: string; secret?: boolean; ref?: string };
type Plain = (field: string, value: string) => boolean | undefined;

const savedPlain: Plain = (field, value) => { try { return plainLoginValue(field, value); } catch { return undefined; } };

/** the step's value fields for what was typed or chosen in the field (element = its name, selector = its locator,
 *  passwordBox = the box itself is a password box) */
export function typedValue(element: string, selector: string, value: string, passwordBox = false, secrets: SecretValues = secretValues,
                           plain: Plain = savedPlain): ValueFields {
  if (!value) return { v: value };
  if (hiddenValues.has(value)) return { v: MASK, secret: true }; // no reference: the platform has it already, nothing is sent
  const box = passwordBox || secretField('', selector);
  if (!box && !secretField(element)) {
    if (plain(element, value) === false) return { v: MASK, secret: true, ref: secrets.keep(value, false) };
    savedAnswers.typed(value);
    return { v: value };
  }
  if (!box && plain(element, value) === true) return { v: value, secret: false };
  return { v: MASK, secret: true, ref: secrets.keep(value) };
}
