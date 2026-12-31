import { SignInProblem } from '../report/failureKind';
import { couldNotSignIn, namesSide, webLogin } from '../run/sideLogin';
import { SkipLogin } from '../signin/skipLogin';

/** the app opened on the web signed in as the test's web person (openSignedInOn), and the tab's own sign-in forgotten */
export interface WebSideDeps {
  open(login: string): Promise<void>;
  /** who the tab was opened as before is not trusted: the person's saved sign-in is put in again, with no new sign-in */
  forgetHeld(): void;
}

/**
 * The web side of a test. A block that names its web person (webSignedInAs) always starts from that person's saved
 * sign-in - the test before may have signed somebody else in on the page - and a refusal names the side and the login.
 */
export async function openWebSide(params: Record<string, string>, d: WebSideDeps): Promise<void> {
  const login = webLogin(params);
  if (!namesSide('web', params)) return d.open(login);
  d.forgetHeld();
  await d.open(login).catch((e: unknown) => {
    if (e instanceof SkipLogin) throw new SkipLogin(couldNotSignIn(login, 'web', e.message));
    if (e instanceof SignInProblem) throw new SignInProblem(couldNotSignIn(login, 'web', e.message));
    throw e;
  });
}

/** why the web person's sign-in was refused earlier in the run; undefined = it was not */
export function webRefusal(params: Record<string, string>, refused: (login: string) => string | undefined): string | undefined {
  try {
    const login = webLogin(params);
    const no = refused(login);
    return no !== undefined && namesSide('web', params) ? couldNotSignIn(login, 'web', no) : no;
  } catch {
    return undefined; // no login set: the page says so
  }
}
