import * as rule from './createdBefore';

/** a project may keep its own older text of createdBefore.ts, which has neither: then nothing more is learned */
const asks = rule as {
  notePlainAdd?(from: object, url: string, body: string, answer: string): void;
  noteTimes?(url: string, asked: string, answer: string): void;
};

/** the app took a call: what its answer says of the time a record was made. plainAdd = a POST that neither says "add" nor was answered "created" */
export function seenAnswer(from: object, url: string, body: string, answer: string, plainAdd: boolean): void {
  if (plainAdd) asks.notePlainAdd?.(from, url, body, answer);
  asks.noteTimes?.(url, `${url} ${body}`, answer);
}
