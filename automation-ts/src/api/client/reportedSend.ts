import { clockOf, noteAnswer } from '../../records/createdBefore';
import { appMadeRecord } from '../../records/givenByApp';
import { seenAnswer } from '../../records/seenAnswer';
import { apiStep, makesRecord } from '../../report/apiStep';
import { blockNow, itemBlock, itemCallEvent, signInBlock } from '../../report/itemCalls';
import { emit } from '../../report/liveEvents';
import { endLooks } from '../../report/looks';
import { callEvent } from '../../report/networkEvents';
import { RecordNames, recordNames } from '../../report/recordNames';
import { nextStep } from '../../report/stepNumbers';
import { HttpSend, json } from './recipe/http';
import { saysNo } from './saysNo';

type Say = (type: string, fields: Record<string, unknown>) => void;
type CallHeaders = Record<string, string | string[] | undefined>;

/**
 * A call of the test's own API client (set-up, clean-up, a sign-in by API) shown in the run's Network like the page's own
 * calls - web, phone or hybrid: address, headers and bodies masked (a
 * token among them); a call that does something is a step too, with the main values it sent (apiStep, a
 * secret as ***; a record by its plain name, never its id). The answer or the error reaches the test unchanged.
 * in a Before / After item block each call is also its item's own step on the run page (itemcall: no value);
 * so is each call of the run's one sign-in block - every case's Sign in item shows them.
 */
export function reportedSend(send: HttpSend, say: Say = emit, names: RecordNames = recordNames, block: () => string = blockNow): HttpSend {
  return async (request) => {
    endLooks(); // a read by API is no step, but its count is not the screen's either
    const step = apiStep(request.method, request.url, request.body, undefined, names);
    if (step) say('step', { n: nextStep(), ...step });
    const sent = Date.now();
    const facts = { method: request.method, url: request.url, sent, request: request.body, headers: request.headers };
    try {
      const answer = await send(request);
      // the records it made or read, so a later step names them, never by id
      if (answer.status >= 200 && answer.status < 300) {
        const makes = makesRecord(request.method, request.url), created = request.method === 'POST' && answer.status === 201;
        names.learn(request.body, answer.text, makes);
        if (created || (makes && request.method === 'POST')) noteAnswer(answer, request.url, request.body ?? '', answer.text, created && step !== null);
        seenAnswer(answer, request.url, request.body ?? '', answer.text, request.method === 'POST' && !created && !makes);
        if (created && !saysNo(json(answer))) appMadeRecord(request.url, request.body ?? '', answer.text, step === null); // no step = a read
      }
      const { headers } = answer as { headers?: CallHeaders }; // a project may have kept its older http.ts or networkEvents.ts
      const got = { ...facts, status: answer.status, ms: Date.now() - sent, response: answer.text, answered: headers };
      say('call', { ...callEvent(got, true), ...clockOf(answer) });
      itemStep(say, block, request.method, request.url, answer.status, Date.now() - sent);
      return answer;
    } catch (e) {
      say('call', callEvent({ ...facts, status: 0, ms: Date.now() - sent, error: e instanceof Error ? e.message : String(e) }, true));
      itemStep(say, block, request.method, request.url, 0, Date.now() - sent);
      throw e;
    }
  };
}

/** the call as its item's own step when a Before / After block or the sign-in block makes it; a report that fails never fails the test */
function itemStep(say: Say, block: () => string, method: string, url: string, status: number, ms: number): void {
  try {
    const now = block();
    if (itemBlock(now) || signInBlock(now)) say('itemcall', itemCallEvent(method, url, status, ms));
  } catch {
    // only the step is missing; the call and the test go on
  }
}
