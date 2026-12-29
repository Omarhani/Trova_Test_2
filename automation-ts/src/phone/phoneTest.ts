import { TestInfo } from '@playwright/test';
import { trovaTest } from '../run/trovaTest';
import { stopFor } from '../run/caseGuard';
import { runStops } from '../run/runStops';
import { blockedSkip } from '../report/blockedSkip';
import { FACTS, LAST_SCREEN } from '../report/failureFacts';
import { screenFactsLine } from './screenFacts';
import { Phone } from './phoneSession';
import { testData } from '../run/testData';
import { watchPhoneLog } from './phoneLogWatch';
import { afterEachCheck } from '../report/checks';
import { PhoneActions } from './phoneActions';
import { startFilm } from './phoneFilmPlayer';
import { BlockMeta } from '../run/blockParams';
import { afterBlock, phoneForBlock } from './phoneForBlock';
import { blockPhoneDeps } from './blockPhoneDeps';
import { phoneFreeOrBlocked } from './phoneFree';
import { waitForEarlyPhone } from './phoneWarmUpDeps';
import { phoneSeen, sayDevice } from '../report/deviceSeen';
import { announcePhone } from './phoneAnnounce';
import { phoneHolds } from './phoneHolds';
import { endFor, keepForBlock, ownLogin, testOutcome, TestOutcome } from './phoneKeepsApp';

/**
 * The phone test base: the run's one phone session, kept from block to block (a new session took 9-20 s)
 * , the app reset at the start of each test as a new session starts it: the run's first phone block, a block with no or
 * another signedInAs, every later test of the same block and keepAppData=false get a clean app; the first test of a
 * later block of the same user keeps its data (the run's sign-in) by itself, as keepAppData=true says; a failed test
 * ends the session and a skipped one drops its user, so the next starts clean. Filmed
 * for the run screen; on a failure the screen's words and its last screen go with the result - the live reporter puts
 * them in the run's console and report.
 */
export const phoneTest = trovaTest.extend<{ phone: Phone }>({
  phone: async ({ trovaCase }, use, testInfo) => {
    void trovaCase; // after the case's own guard
    const stopped = stopFor('phone', runStops.read()); // only a case that uses the phone stops for it
    if (stopped) blockedSkip(testInfo, 'setup', stopped);
    await waitForEarlyPhone(); // the run's phone may be opening while the earlier blocks ran
    const params = blockParams(testInfo);
    const login = ownLogin(params); // only the block's own phoneSignedInAs or signedInAs - none = a sign-up / first-run case
    const deps = blockPhoneDeps(login, testInfo.project.name);
    const kept = deps.kept();
    await phoneFreeOrBlocked(testInfo, kept?.sessionId); // held by something else: 2 min at most, then BLOCKED
    const keep = keepForBlock(params, kept, login, testInfo.project.name); // a later block of the same user stays signed in
    phoneHolds.set(keep ? login : '');
    const { phone, filmPort } = await phoneForBlock(keep, deps);
    sayDevice(phoneSeen(phone.capabilities as Record<string, unknown>)); // the run shows the phone it used
    announcePhone(phone); // the platform's step help works on this same phone session when a step gets stuck
    const stopFilm = startFilm(filmPort);
    const stopPictures = afterEachCheck(() => PhoneActions.picture(phone)); // a picture after every check too
    const stopLog = watchPhoneLog(phone, testData.mobile().appPackage ?? ''); // Problems + Network live
    let outcome: TestOutcome = 'failed';
    try {
      await use(phone);
      outcome = testOutcome(testInfo.status, testInfo.expectedStatus);
      if (outcome === 'failed') await keepFailure(phone, testInfo);
    } finally {
      await stopLog();
      stopPictures();
      stopFilm();
      await afterBlock(phone, endFor(outcome, params, phoneHolds.get()), filmPort, deps);
    }
  },
});

function blockParams(testInfo: TestInfo): Record<string, string> {
  return (testInfo.project.metadata as BlockMeta | undefined)?.params ?? {};
}

async function keepFailure(phone: Phone, testInfo: TestInfo): Promise<void> {
  const xml = await phone.getPageSource().catch(() => '');
  if (xml) await testInfo.attach(FACTS, { body: screenFactsLine(xml), contentType: 'text/plain' });
  const shot = await phone.takeScreenshot().catch(() => '');
  if (shot) await testInfo.attach(LAST_SCREEN, { body: Buffer.from(shot, 'base64'), contentType: 'image/png' });
}
