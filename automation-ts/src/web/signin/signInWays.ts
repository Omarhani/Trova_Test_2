import { recipeFor } from '../../signin/signIns';
import { sharedSignIn } from '../../signin/sharedSignIn';
import { screenRecipe } from './keptSignIn';
import { SignInResult } from '../../api/client/recipe/recipeSignIn';
import { JsonObject } from '../../api/client/recipe/json';

/** what apiProven reads: the platform's shared sign-in of the login (throws = refused), the login's web recipe (throws = none) */
export interface ProvenDeps {
  shared: (login: string) => SignInResult | undefined;
  recipe: (login: string) => JsonObject;
}

const DEPS: ProvenDeps = {
  shared: (login) => sharedSignIn(login, false),
  recipe: (login) => recipeFor(login, 'web'),
};

/** a learned recipe that never signed in yet - not trusted until it worked once */
const NOT_TRIED = 'new';

/**
 * The login's sign-in call is known and proven on this environment - the platform's shared sign-in
 * worked, or the login has its sign-in recipe and the platform's own sign-in was not refused. Else the run signs in on the
 * screen once and keeps the full browser state (the kept sign-in). A recipe the platform only prefilled from a
 * seed is not proven.
 */
export function apiProven(login: string, d: ProvenDeps = DEPS): boolean {
  try {
    if (d.shared(login)) return true;
  } catch {
    return false; // the platform's own sign-in behind the screens was refused
  }
  try {
    const { source, trust } = d.recipe(login);
    return trust !== NOT_TRIED && !(typeof source === 'string' && source.startsWith('Prefilled'));
  } catch {
    return false;
  }
}

/**
 * API FIRST: the login has a quick sign-in to try before the screen -
 * a proven one, or any recipe the platform has (a prefilled one too), not a learned one that never worked yet. Its
 * shared sign-in refused = none.
 */
export function quickKnown(login: string, d: ProvenDeps = DEPS): boolean {
  if (apiProven(login, d)) return true;
  try {
    d.shared(login);
    const { calls, trust } = d.recipe(login);
    return calls !== undefined && trust !== NOT_TRIED;
  } catch {
    return false;
  }
}

/** the login has saved sign-in steps for the sign-in screen */
export function screenKnown(login: string): boolean {
  try {
    return screenRecipe(login) !== undefined;
  } catch {
    return false;
  }
}
