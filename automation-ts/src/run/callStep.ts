import { createHash } from 'node:crypto';
import { test } from '@playwright/test';
import { AnswerCheck, AnswerRead, CheckLine, readAnswer } from '../api/client/answerCheck';
import { addressOf, AppApi, CallValues } from '../api/client/appApi';
import type { HttpAnswer } from '../api/client/http';
import { madeRecords } from '../records/madeRecords';
import { givenIds, keepAnswer } from '../records/ownRecords';
import { checkCall } from '../report/checks';
import { maskBody, serverSaid } from '../report/networkEvents';
import { savedSecretValues } from '../report/savedSecrets';
import { secretField } from '../report/secretValues';
import { BlockMeta, param } from './blockParams';
import { bodyOf, fillNames, fold, foldedIn, namesIn } from './callValues';
import { caseRecords } from './caseRecords';
import { credentials, runLogin } from './credentials';
import { asObject, asText, section } from './runDataFile';
import { HiddenValues, hiddenValues, notRead } from './hiddenValues';
import { runRecords } from './runRecords';
import { blockParams, sideLogin } from './sideLogin';
import { fresh } from './runStamp';
import { numberInAnswer, savedNumbers } from './savedNumbers';
import { testData } from './testData';

/** one value sent: id = the record the call is about (only a value a step or a set-up kept), own = the signed-in account's id */
export interface StepValue { field: string; in: 'body' | 'query' | 'path'; kind?: string; value: string; id?: boolean; own?: boolean }

/**
 * A step of the test case that is one call, as the case has it now (the run's data file): the login, the values, what must
 * come back and what is kept. record = the clean-up that deletes the record it makes, by the kept value's name;
 * removes = the names of the ids it deletes.
 */
export interface CallStep {
  print: string; name: string; side: 'web' | 'phone'; method: string; path: string; as?: string; writes: boolean; values: StepValue[];
  checks: AnswerCheck[]; keeps: Record<string, string>; record?: { key: string; name: string }; removes?: string[];
  /** the names the case saves the new record's number under, for the next cases */
  saves?: string[];
}

/** what the run page shows of the step */
interface Shown { step: number; print: string; ms: number; checks: CheckLine[]; said: string | null; lost: string[]; sent: string; answer: string }
/** the step's end as it is kept: a second try of the test reads it and sends nothing */
interface Done { wrong?: { expected: string; actual: string } | string; kept: Record<string, string>; api: Partial<Shown> }

const NOT_KNOWN = 'The call was sent and its answer is not known - it is not sent again';
const MAX = 20_000;
const TOKEN = /\beyJ[\w-]{10,}(\.[\w-]*)*/g;
/** what this test's steps kept so far, by name */
const kept = new Map<string, Record<string, string>>();

/**
 * Step n of the test case, sent once by send - the call's own method in src/api/services. A value that is missing stops it
 * before anything is sent. A check that is not true fails the test with what was expected and what came back. When the test
 * is tried again, a call that makes, changes or deletes the same record is not sent again: its first end counts.
 */
export async function callStep(n: number, send: (api: AppApi, values: CallValues) => Promise<HttpAnswer>): Promise<void> {
  const { step, data, made } = stepOf(n);
  const id = test.info().testId;
  const login = step.as?.trim() || sideLogin(step.side, blockParams()) || runLogin(param('signedInAs', ''));
  const api = await AppApi.signedInAs(login, step.side);
  const own = kept.get(id) ?? {};
  kept.set(id, own);
  let done: Done;
  try {
    const from = sourcesOf(own, data, made, login);
    const values = valuesOf(step, from, api);
    const checks = step.checks.map((c) => ({ ...c, value: c.value === undefined ? undefined : fillNames(c.value, from) }));
    const sent = `${step.method} ${addressOf(step.path, values, (part) => part)}\nSent as ${login}${values.body === undefined ? '' : `\n${JSON.stringify(values.body)}`}`;
    done = await once(`callStep|${id}|${n}|${createHash('sha1').update(sent).digest('hex')}`, step.writes, async () => savedOf(step, settled(await timed(() => send(api, values)), checks, step.keeps)));
    done.api = { step: n, print: step.print, sent: hidden(sent), ...done.api };
  } catch (e) {
    if (!(e instanceof NotSent)) throw e;
    done = { wrong: `Nothing was sent: ${e.message}`, kept: {}, api: { step: n } };
  }
  Object.assign(own, done.kept);
  records(step, done, own);
  checkCall(step.name, done.wrong, done.api);
}

class NotSent extends Error {}

/** the step as the case of this block has it ("TC-9 - Cancel a leave", "TC-9, TC-10 - ...") */
function stepOf(n: number): { step: CallStep; data: Record<string, string>; made: Record<string, string> } {
  const keys = test.info().project.name.split(' - ')[0].split(',').map((k) => k.trim());
  for (const key of keys) {
    const found = asObject(section('apiSteps')[key]);
    const step = asObject(found.steps)[String(n)];
    if (step !== undefined) return { step: step as unknown as CallStep, data: texts(found.data), made: texts(found.fresh) };
  }
  throw new Error(`Step ${n} of ${keys.join(', ')} is not a call any more - automate the test case again`);
}

/** in order: kept by a step before, made by the set-up, the block's values, the case's data, the shared test data, the login's fields, a value made new */
function sourcesOf(own: Record<string, string>, data: Record<string, string>, made: Record<string, string>, login: string): ((name: string) => string | undefined)[] {
  const info = test.info();
  const stamp = param('run', '{run}');
  const filled = (v: string | undefined, name = ''): string | undefined => (v === undefined ? undefined : HiddenValues.marks(v) ? hiddenValues.used(fresh(hiddenValues.open(name, v), stamp)) : fresh(v, stamp));
  const saved = (name: string): Record<string, string> => (credentials.names().some((l) => l.toLowerCase() === name.toLowerCase()) ? credentials.of(name) : {});
  const params = Object.fromEntries(Object.entries((info.project.metadata as BlockMeta).params ?? {}).filter(([, v]) => !notRead(v) || HiddenValues.marks(v)));
  const shared = saved('Shared test data'), fields = saved(login);
  return [
    (k) => foldedIn(own, k),
    (k) => caseRecords.named(info.title, info.project.name, k) ?? savedNumbers.find(k),
    (k) => (fold(k) === 'run' ? stamp : undefined),
    (k) => filled(foldedIn(params, k) ?? foldedIn(data, k) ?? foldedIn(shared, k) ?? foldedIn(fields, k) ?? foldedIn(made, k), k),
  ];
}

/** every value with its names filled; the id of a record is only ever a kept one */
function valuesOf(step: CallStep, from: ((name: string) => string | undefined)[], api: AppApi): CallValues {
  const rows = step.values.map((v) => {
    const only = v.id || v.own;
    let text = fillNames(v.value, only ? from.slice(0, 2) : from);
    if (!v.id && v.in === 'body') text = text.replace(/^\s*\{([^{}]+)}\s*$/, (whole, k: string) => api.own(k) ?? whole); // the signed-in account's own value
    const left = namesIn(text)[0];
    if (left) throw new NotSent(`{${left}} has no value - ${only ? 'no step before this one kept it' : "it is not in Test data, the case's data or a step before"}`);
    return { ...v, value: text };
  });
  const of = (where: string): Record<string, string> => Object.fromEntries(rows.filter((r) => r.in === where && (where === 'path' || r.value.trim() !== '')).map((r) => [r.field, r.value]));
  if (step.writes && testData.prodServer() && !testData.prodServerYes()) throw new NotSent('this is the Production server, and the run was not told Yes to change it');
  return { only: `${step.method} ${step.path}`, path: of('path'), query: of('query'), body: bodyOf(rows) };
}

/** a call that writes goes once for the same record, also when the test is tried again; sent is kept before the call */
async function once(key: string, writes: boolean, send: () => Promise<Done>): Promise<Done> {
  if (!writes) return send();
  const before = test.info().retry > 0 ? runRecords.newestFirst(key) : []; // a first try always sends
  if (before.length > 0) return before[0] === '' ? { wrong: NOT_KNOWN, kept: {}, api: {} } : JSON.parse(before[0]) as Done;
  runRecords.keep(key, '');
  const done = await send();
  runRecords.keep(key, JSON.stringify(done));
  return done;
}

async function timed(send: () => Promise<HttpAnswer>): Promise<{ answer?: HttpAnswer; why?: string; ms: number }> {
  const t0 = Date.now();
  try {
    return { answer: await send(), ms: Date.now() - t0 };
  } catch (e) {
    return { why: e instanceof Error ? e.message : String(e), ms: Date.now() - t0 };
  }
}

function settled(got: { answer?: HttpAnswer; why?: string; ms: number }, checks: AnswerCheck[], keeps: Record<string, string>): Done {
  if (!got.answer) return { wrong: `${got.why} - the call is not sent again`, kept: {}, api: { ms: got.ms } };
  const read = readAnswer(got.answer.status, got.answer.text, checks, keeps);
  for (const [name, value] of Object.entries(read.kept)) {
    if (value.search(TOKEN) < 0) continue;
    delete read.kept[name];
    read.lost.push(`{${name}} was not kept: it is a sign-in token`);
  }
  const refused = read.checks.some((c) => c.field === 'ANSWER' && !c.passed);
  const said = refused ? hidden(serverSaid(got.answer.text).msg) || null : null;
  return { wrong: wrongOf(read, said), kept: read.kept, api: { ms: got.ms, checks: read.checks.map(hiddenLine), said, lost: read.lost, answer: hidden(got.answer.text.trim()) } };
}

/** "save it as <order_number>" on a call: the number its answer gives, kept for the next cases; not said = the step fails */
function savedOf(step: CallStep, done: Done): Done {
  const given = new Set<string>();
  for (const name of done.wrong ? [] : step.saves ?? []) {
    const value = foldedIn(done.kept, name) ?? numberInAnswer(name, done.api.answer ?? '');
    if (value === undefined || foldedIn(done.kept, name) === undefined && given.has(value)) return { ...done, wrong: { expected: 'the new record shows its number', actual: 'the answer does not say its number' } };
    given.add(value); // one answer is one record: a second name never gets the same number
    done.kept[name] = value;
    savedNumbers.keep(name, value);
  }
  return done;
}

const RULES = { IS: 'is', IS_NOT: 'is not', HAS: 'has', HAS_NOT: 'does not have', THERE: 'is there' };

function wrongOf(read: AnswerRead, said: string | null): Done['wrong'] {
  const bad = read.checks.filter((c) => !c.passed).map(hiddenLine);
  if (bad.length === 0) return undefined;
  const label = (c: CheckLine): string => (c.field === 'ANSWER' ? 'The answer' : (c.field.split('.').pop() ?? c.field).replace(/\[]/g, ''));
  return { expected: bad.map((c) => `${label(c)} ${RULES[c.rule]}${c.expected === null || c.rule === 'THERE' ? '' : ` ${c.expected}`}`).join('; '), actual: bad.map((c) => c.actual).join('; ') + (said ? ` - the app said: ${said}` : '') };
}

/**
 * the clean-up's part: the id of the record this step made - also when a check is not true, because a value is kept only of
 * an answer that said yes - and a record it deleted
 */
function records(step: CallStep, done: Done, all: Record<string, string>): void {
  const passed = done.wrong === undefined;
  const made = step.record && (passed || step.writes) && foldedIn(done.kept, step.record.name);
  if (step.record && made) {
    const kind = { key: step.record.key, noun: 'record' };
    madeRecords.keep(kind, made);
    if (step.writes && !givenIds(madeRecords, kind, made).includes(made)) keepAnswer(madeRecords, kind, made, made);
  }
  if (!passed) return;
  const info = test.info();
  for (const name of step.removes ?? []) {
    const id = foldedIn(all, name) ?? caseRecords.named(info.title, info.project.name, name);
    if (id) madeRecords.deletedByTestAnyKind(id);
  }
}

const hiddenLine = (c: CheckLine): CheckLine => {
  const secret = secretField(c.field.split('.').pop() ?? '');
  return { ...c, expected: c.expected === null ? null : secret ? '•••' : hidden(c.expected), actual: secret ? '•••' : hidden(c.actual) };
};

/** without the saved secrets, the sign-in tokens and the values of secret fields */
function hidden(text: string): string {
  let out = maskBody(text).replace(TOKEN, '•••');
  for (const s of savedSecretValues()) out = out.split(s).join('•••');
  out = hiddenValues.hide(out);
  return out.length > MAX ? `${out.slice(0, MAX)}…` : out;
}

const texts = (v: unknown): Record<string, string> => Object.fromEntries(Object.entries(asObject(v as never)).map(([k, x]) => [k, asText(x)]));
