// D-140: the visitor's address as stated by our own web app. It is believed only with the shared secret, so anyone calling
// the API directly cannot choose an address. Pure.
import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';
import { canonicalIp, parseIp } from '@vantage/config';

export const PROXY_SECRET_HEADER = 'x-vantage-proxy-secret';
export const CLIENT_IP_HEADER = 'x-vantage-client-ip';

const digest = (v: string): Buffer => createHash('sha256').update(v).digest();

export function vouchedClientIp(
  headers: IncomingHttpHeaders,
  secret: string | undefined,
): string | undefined {
  const sent = headers[PROXY_SECRET_HEADER];
  const claimed = headers[CLIENT_IP_HEADER];
  if (secret === undefined || typeof sent !== 'string' || typeof claimed !== 'string') {
    return undefined;
  }
  if (!timingSafeEqual(digest(sent), digest(secret))) return undefined;
  const ip = parseIp(claimed);
  return ip === null ? undefined : canonicalIp(ip);
}
