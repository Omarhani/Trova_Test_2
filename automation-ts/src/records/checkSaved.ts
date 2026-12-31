import { checkAfter } from '../report/checks';
import { MissingData } from '../report/failureKind';
import { emit } from '../report/liveEvents';
import { SaveCall, savedAnswers } from '../report/savedAnswers';
import { answerOf, CallKind, deletes, holds, kindOfCall } from './saveCall';

const PROOF = "The app's answer to the save";
const NOT_SEEN = "The app's own answer to this save cannot be seen here, so the Expected of the case decides";
const LIMIT_MS = 15_000;
const EVERY_MS = 100;
/** how long nothing new may come before the result counts: a good answer at once, any other after the app had time to try again */
const CALM_MS = { saved: 200, unseen: 1_000, unclear: 1_000, refused: 3_000, nothing: LIMIT_MS, waits: LIMIT_MS, unanswered: LIMIT_MS };

type Result = { is: keyof typeof CALM_MS; words?: string };

/**
 * The proof of a save that should work: the app's own answer to it, with no extra step on the screen. A page that says
 * "saved" while the app refused is Failed. An answer that cannot be seen is told in one line and proves nothing: then the
 * checks of the test decide. The yes proves the save alone: what the Expected says is proven by its own check.
 * Gives back what the save gave, like the message of the page.
 */
export async function checkSaved<T>(save: () => Promise<T>): Promise<T> {
  await savedAnswers.begin();
  try {
    const gave = await save();
    const end = await settled();
    tell(end.is === 'nothing' && await savedAnswers.worker() ? { is: 'unseen' } : end);
    return gave;
  } finally {
    savedAnswers.end();
  }
}

async function settled(): Promise<Result> {
  const until = Date.now() + LIMIT_MS;
  await savedAnswers.readAgain();
  let last = result(), count = savedAnswers.calls().calls.length, since = Date.now();
  while (Date.now() < until && Date.now() - since < CALM_MS[last.is]) {
    await new Promise((r) => setTimeout(r, EVERY_MS));
    await savedAnswers.readAgain();
    const now = result(), calls = savedAnswers.calls().calls.length;
    if (now.is !== last.is || calls !== count) since = Date.now();
    last = now;
    count = calls;
  }
  return last;
}

function result(): Result {
  const { calls, seen, phone } = savedAnswers.calls();
  const of = (kind: CallKind): SaveCall[] => newest(calls.filter((c) => kindOfCall(c, savedAnswers.typedValues) === kind));
  const named = of('save'), maybe = of('maybe'), all = named.length ? named : maybe;
  const texts = all.filter((c) => savedAnswers.carries(c)), own = texts.length ? texts : all.filter((c) => savedAnswers.mayHide(c));
  const count = texts.length ? all.filter((c) => texts.includes(c) || holds(c, savedAnswers.typedValues)) : all; // beside the call with the typed text, one that holds nothing typed says nothing of the save
  const said = count.map(answerOf), good = [...said, ...maybe.filter((c) => savedAnswers.carries(c)).map(answerOf)].some((a) => a.said === 'yes');
  for (const a of own.length ? own.map(answerOf) : good ? [] : said) if (a.said === 'no') return { is: 'refused', words: a.words }; // no beside a yes, and nothing tells which one was the save: unclear
  if (said.some((a) => a.said === 'waits')) return { is: phone || good ? 'unanswered' : 'waits' }; // the log of a phone may never tell the answer
  if (named.length && said.every((a) => a.said === 'yes') && count.some((c) => deletes(c) || savedAnswers.mayKeep(c))) return { is: 'saved' }; // else a side call: what was typed never went out
  return { is: all.length ? 'unclear' : seen ? 'nothing' : 'unseen' };
}

/** the same call sent again (after a new sign-in, or a try more) counts by its last answer */
const newest = (calls: SaveCall[]): SaveCall[] => [...new Map(calls.map((c) => [`${c.method} ${c.url} ${c.body ?? ''}`, c])).values()];

function tell({ is, words = '' }: Result): void {
  if (is === 'saved') { checkAfter(PROOF, 'saved', 'saved', false); savedAnswers.saidYes(); }
  else if (is === 'refused') checkAfter(PROOF, words, 'saved', false);
  else if (is === 'nothing') checkAfter(PROOF, 'nothing was sent to the app', 'saved', false);
  else if (is === 'waits') throw new MissingData(`Could not check - the app did not answer the save within ${LIMIT_MS / 1000} s`);
  else emit('note', { text: NOT_SEEN });
}
