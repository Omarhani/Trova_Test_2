import { test as base } from '@playwright/test';
import { blockedSkip } from '../report/blockedSkip';
import { checksMade } from '../report/checks';
import { emit } from '../report/liveEvents';
import { nextStep } from '../report/stepNumbers';
import { afterSteps, blockRole, retryGate, stopFor } from './caseGuard';
import { blockNow } from './blockNow';
import { blockBook, NEEDS_BLOCK, needsSkip } from './blockNeeds';
import type { BlockMeta } from './blockParams';
import { cleanupNote } from './cleanupNote';
import { recordsHanded } from './caseRecords';
import { hiddenValues } from './hiddenValues';
import { leftRecord } from './leftRecord';
import { NOT_CHECKED } from '../web/signin/languageGuard';
import { LANGUAGES } from '../web/signin/otherLanguage';
import { onStepsEnd } from './stepsEnd';
import { retryBook } from './retryBook';
import { runStops } from './runStops';
import { saidWhy } from './saidWhy';
import '../web/signin/screenFirstWeb'; // a web sign-in with no proven quick sign-in is made once on the screen

/**
 * the base of every TS case (API, web and phone). Before its steps: a second try that the reporter did not
 * allow steps aside at once (only a set-up problem is tried again); a run whose app server the pre-run check found down
 * is BLOCKED at once with its one reason (the phone stop is the phone's own: a clean-up by API in a phone spec runs). After them: a case that passed without a single check of its expected result FAILS.
 */
export const trovaTest = base.extend<{ trovaCase: void }>({
  trovaCase: [async ({}, use, testInfo) => {
    await hiddenValues.load(); // before the first step: no step, picture or line of this test shows one
    const role = blockRole(testInfo.title, testInfo.project.name);
    blockNow.set(role); // a clean-up runs by API even after a case's sign-in was stopped
    const kept = retryGate(testInfo.retry, retryBook.allowed(testInfo.testId));
    testInfo.skip(kept !== undefined, kept);
    const params = (testInfo.project.metadata as BlockMeta | undefined)?.params ?? {};
    if (params[LANGUAGES]) leftRecord.begins(testInfo.project.name, params[NEEDS_BLOCK]);
    const needs = needsSkip(params, blockBook) ?? (params[LANGUAGES] ? leftRecord.needsLeft() : undefined);
    const deletes = needs !== undefined && !!params[LANGUAGES] && leftRecord.deletesIt(); // after a stopped save of a language, the record made before it
    testInfo.skip(needs !== undefined && !deletes, needs); // the block it needs did not pass: Skipped, naming it
    const stopped = stopFor('api', runStops.read()); // the app's server: every case; the phone: only a case that uses it (phoneTest)
    if (stopped) blockedSkip(testInfo, 'setup', stopped);
    const noValue = hiddenValues.missing(params);
    if (noValue) blockedSkip(testInfo, 'setup', noValue); // no answer of the app
    const why = saidWhy(testInfo.file, testInfo.line);
    if (why) emit('check', { n: nextStep(), ok: true, d: why, c: why }); // told to the tester, never counted as a check
    const before = { checks: checksMade(), records: recordsHanded() };
    let atStepsEnd: number | undefined;
    cleanupNote.begin();
    onStepsEnd(testInfo, () => { atStepsEnd = checksMade(); cleanupNote.stepsEnded(); }); // a check in the case's clean-up (afterEach) does not count
    await use();
    cleanupNote.begin();
    blockNow.set(undefined);
    if (deletes && testInfo.status !== 'passed') blockedSkip(testInfo, 'language', NOT_CHECKED); // the cases before it did not run: no answer of the app
    if (params[LANGUAGES] && role === 'case' && testInfo.status === 'passed') leftRecord.passed(testInfo.title);
    const v = afterSteps(role, testInfo.status ?? '', (atStepsEnd ?? checksMade()) - before.checks, recordsHanded() - before.records);
    if (v.blocked) blockedSkip(testInfo, 'setup', v.blocked);
    if (v.failed) throw new Error(v.failed);
  }, { auto: true }],
});
