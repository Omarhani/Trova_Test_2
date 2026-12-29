import { Browser, Page, TestInfo } from '@playwright/test';
import { blockedSkip } from '../report/blockedSkip';
import { inNewBrowser, triesFrom } from '../run/chainTries';
import { blockParams } from '../run/sideLogin';
import { trovaTest } from '../run/trovaTest';
import { runSignInBook } from '../signin/runSignInBook';
import { SkipLogin } from '../signin/skipLogin';
import { keepTestEnd } from './lastScreen';
import { openKeepingEnd } from './openKeepingEnd';
import { openWebSide, webRefusal } from './openWebSide';
import { openWhileAnswering } from './openWhileAnswering';
import { forgetHeld, heldLogin, holdLogin } from './signin/heldLogin';
import { firstPageOfNew, firstTabAgain, joinNewBrowser, joinSharedBrowser, sharedTab } from './sharedBrowser';
import { openSignedInOn } from './signedInPage';
import { LANGUAGES, openInFirst, openInOther, ownBrowserValues, pageSettingsOf } from './signin/otherLanguage';
import { proveSignedIn } from './signin/appProof';
import { provedAndLooked } from './signin/pageLook';
import { languageNotes } from './signin/roundLanguage';
import { NOT_CHECKED } from './signin/languageGuard';
import { putSaved } from './signin/savedState';
import { noNewBrowser, NotTaken, sayNoNewBrowser } from './signin/notTaken';
import { emit } from '../report/liveEvents';
import { testData } from '../run/testData';
import { leftRecord } from '../run/leftRecord';
import { watchFrozen } from './frozenPage';
import { answerWithin } from '../core/dynamicWait';
import { picturesAfterChecks, stepPictures } from './stepPictures';

/**
 * The web test base: the run's ONE browser and tab for every block (one browser per
 * suite), the block's login opened in it with the run's ONE sign-in of that
 * login (SignInGate: signed in once, then reused and proved, never signed in again by a case), its calls, console and step pictures on the run screen; on a failure the page's address, its menu texts
 * and the last screen of every test, passed or failed.
 */
export const webTest = trovaTest.extend<{ page: Page; refusedLogin: void }, { browser: Browser; tab: Page }>({
  // the app refused this login's sign-in earlier in the run: skipped at once, before the browser is touched (SKIPPED)
  refusedLogin: [async ({ trovaCase }, use, testInfo) => {
    void trovaCase; // after the case's own guard
    const no = webRefusal(blockParams(), (login) => runSignInBook.refused(login));
    if (no !== undefined) blockedSkip(testInfo, 'signin', no);
    await use();
  }, { auto: true }],
  browser: [async ({}, use, info) => {
    const { browser, own } = await (isNew(info.project.metadata.params) ? joinNewBrowser() : joinSharedBrowser());
    await use(browser);
    if (own) await browser.close();
  }, { scope: 'worker' }],
  tab: [async ({ browser }, use, info) => {
    const tab = await sharedTab(browser);
    if (isNew(info.project.metadata.params)) firstPageOfNew(tab);
    await use(tab);
  }, { scope: 'worker' }],
  page: async ({ tab: joined }, use, testInfo) => {
    let tab = firstTab ?? joined, stay = false;
    const keepScreen = (): Promise<void> => keepTestEnd(tab, (name, a) => testInfo.attach(name, a), true);
    // a proof run: a browser that stops answering while the page opens ends the case in 60 s, never its 5 minutes
    let person = '';
    const open = (): Promise<void> => openWhileAnswering(tab, () => openWebSide(blockParams(), { open: (login) => openRound(tab, person = login, stay), forgetHeld }));
    const openHere = (): Promise<void> => open().catch(async (e: unknown) => {
      if (!(e instanceof NotTaken)) throw e;
      firstTab = await firstTabAgain();
      if (firstTab) noNewBrowser.keep(e.message);
      tab = firstTab ?? tab;
      stay = true; // refused here too = the sign-in ended, told as always
      await open();
    });
    await openKeepingEnd(openHere, keepScreen).catch((e: unknown) => {
      saveStopped(person, testInfo);
      if (e instanceof SkipLogin) blockedSkip(testInfo, 'signin', e.message);
      throw e;
    });
    const stopPictures = picturesAfterChecks(tab);
    const stopWatch = watchFrozen(tab); // a frozen page ends the case in 20 s, BLOCKED - never its 5 minutes
    await use(tab);
    stopWatch();
    stopPictures();
    await answerWithin(stepPictures.done(tab), 5000, undefined); // the last step's picture first
    await keepTestEnd(tab, (name, a) => testInfo.attach(name, a), testInfo.status !== testInfo.expectedStatus);
    saveStopped(person, testInfo);
  },
});

/** the first browser's tab in this block's process, once the app did not sign the new one in */
let firstTab: Page | undefined;
/** the round starts in a new browser, and the app signs that one in */
const isNew = (params: Record<string, string> | undefined): boolean => inNewBrowser(params) && noNewBrowser.why() === undefined;

/** a save of a language was stopped in this case: passed or red, it could not be checked and is never tried again */
function saveStopped(login: string, testInfo: TestInfo): void {
  if (!blockParams()[LANGUAGES] || !languageNotes.of(login).stopped) return;
  languageNotes.add(login, { stopped: false });
  leftRecord.stopped();
  blockedSkip(testInfo, 'language', NOT_CHECKED);
}

/** a proof run's round in a new browser opens the app in its other language when only the browser keeps it; every other block as always */
async function openRound(tab: Page, login: string, stay: boolean): Promise<void> {
  const params = blockParams(), away = inNewBrowser(params) ? noNewBrowser.why() : undefined;
  const notTaken = isNew(params) && !stay ? (why: string): never => { throw new NotTaken(why); } : undefined;
  const open = (seen = false): Promise<void> => openSignedInOn(tab, login, undefined, seen, notTaken);
  if (away !== undefined) {
    await open();
    if (params[LANGUAGES]) emit('language', { code: '' });
    return sayNoNewBrowser(away);
  }
  if (!params[LANGUAGES] || triesFrom(process.env) < 2) return open();
  const notes = { note: languageNotes.of, keep: languageNotes.add };
  if (!inNewBrowser(params)) return openInFirst(tab, login, params[LANGUAGES], notes, open);
  await openInOther(tab, login, params[LANGUAGES], { ...notes, saved: (l) => runSignInBook.saved(l), held: heldLogin, hold: holdLogin, forget: forgetHeld,
    put: (saved) => putSaved(tab, saved), prove: () => provedAndLooked(tab, () => proveSignedIn(tab, testData.webUrl())),
    settings: pageSettingsOf, own: ownBrowserValues }, open);
  if (!languageNotes.of(login).now) emit('language', { code: '' }); // this login's part was an ordinary one: the pass is not said to be in the other language
}
