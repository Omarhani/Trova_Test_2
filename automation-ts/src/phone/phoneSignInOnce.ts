import { kindOf, SignInProblem } from '../report/failureKind';
import { runSignInBook } from '../signin/runSignInBook';
import { blockParams, couldNotSignIn, namesSide, sideLogin } from '../run/sideLogin';
import { otherUser } from './phoneKeepsApp';
import { phoneHolds } from './phoneHolds';

/** where the run keeps a failed phone sign-in (the run's sign-in book; a "phone|" name never meets a web login) */
export interface PhoneSignInBook {
  refused(name: string): string | undefined;
  refuse(name: string, why: string): void;
}

/**
 * ONE sign-in on the phone per login and run. The first failure ends its case with its reason and is booked; every
 * later case of that login is BLOCKED at once, with no new wait. A set-up problem (the phone session lost, the network)
 * is not booked - the case gets its one more try and signs in again. In a block that names the phone's person
 * (phoneSignedInAs) an app that still holds that person is not signed in again, nobody else is signed in, and a refusal
 * is "could not check" with the side and the login's name.
 */
export async function phoneSignInOnce(userName: string, signIn: () => Promise<void>, book: PhoneSignInBook = runSignInBook,
  params: Record<string, string> = blockParams()): Promise<void> {
  const named = namesSide('phone', params);
  if (named) {
    const person = sideLogin('phone', params);
    if (otherUser(userName, person)) throw new SignInProblem(`The phone is for ${person} in this test, not for ${userName}`);
    if (!otherUser(userName, phoneHolds.get())) return;
  }
  const name = `phone|${userName.trim().toLowerCase()}`;
  const before = book.refused(name);
  if (before) throw new SignInProblem(`The phone sign-in of ${userName} failed earlier in this run (${before}) - this case could not run`);
  try {
    await signIn();
    phoneHolds.set(userName);
  } catch (e) {
    const said = e instanceof Error ? e.message : String(e);
    if (kindOf(`${e instanceof Error ? e.name : 'Error'}: ${said}`).kind === 'setup') throw e;
    book.refuse(name, said.split(/\r?\n/)[0].slice(0, 200));
    if (named) throw new SignInProblem(couldNotSignIn(userName, 'phone', said));
    throw e;
  }
}
