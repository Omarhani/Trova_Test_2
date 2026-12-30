import { Page } from '@playwright/test';
import { emit } from '../../report/liveEvents';
import { plainLoginValue } from '../../report/savedSecrets';
import { MASK, secretField, SecretValues, secretValues } from '../../report/secretValues';
import { nextStep } from '../../report/stepNumbers';
import { stepPictures } from '../stepPictures';

type Say = (type: string, fields: Record<string, unknown>) => void;

/** one step's words: its element, and for a typed field its value or *** with the secret's reference */
export type StepWords = { e: string; v?: string; secret?: boolean; ref?: string };
/** what was typed in the login's field; hidden = a password box, or a box that could not be read */
export type Typed = { login: string; value: string; hidden: boolean };
type Plain = (login: string, field: string, value: string) => boolean | undefined;

/**
 * The words of a typed field. The value shows only when it surely may (the login's field is listed as plain and its box
 * showed it); else *** with the reference of the value, which goes only to the platform's own secret channel. With
 * no value given a secret is *** and any other field only its name.
 */
export function typedWords(field: string, typed?: Typed, secrets: SecretValues = secretValues,
                           plain: Plain = (login, name, value) => plainLoginValue(name, value, login)): StepWords {
  const name = field.trim() || 'the box';
  if (!typed?.value) return secretField(name) ? { e: name, v: MASK } : { e: name };
  return !typed.hidden && surely(() => plain(typed.login, field, typed.value)) ? { e: name, v: typed.value, secret: false }
    : { e: name, v: MASK, secret: true, ref: secrets.keep(typed.value, false) };
}

function surely(plain: () => boolean | undefined): boolean {
  try { return plain() === true; } catch { return false; }
}

/**
 * So a run page never says "No steps were recorded" or "No pictures for this test" for a sign-in: every step of a
 * sign-in on the screen is a step of the run page with its picture, like any web step - "Open" the sign-in page,
 * "Type" each field with its value (a secret as ***), "Click" each button, and where it stopped.
 */
export function signInStepShown(page: Page, action: string, words: StepWords, say: Say = emit): void {
  const n = nextStep();
  say('step', { n, a: action, ...words });
  stepPictures.shoot(page, n);
}
