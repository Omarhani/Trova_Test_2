import { maskBody } from './networkEvents';

/** an auth header, cookie or API key written with "=": its name stays, the whole rest of the line goes */
const HEADER = /\b(proxy-authorization|authorization|set-cookie|cookie|x-api-key|api[-_]?key)\s*=\s*\S.*$/gim;

/**
 * A line of the phone's own log made safe for the run screen: no token, password, OTP, PIN, cookie or auth header leaves
 * the run - by the rules of the Network (networkEvents.maskBody), so the app's own words about a password stay.
 */
export function maskLogText(text: string): string {
  return maskBody((text ?? '').replace(HEADER, '$1: ***'));
}
