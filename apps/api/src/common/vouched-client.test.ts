import { describe, expect, it } from 'vitest';
import { CLIENT_IP_HEADER, PROXY_SECRET_HEADER, vouchedClientIp } from './vouched-client.js';

const secret = 's'.repeat(40);
const headers = (sent: string, ip: string) => ({
  [PROXY_SECRET_HEADER]: sent,
  [CLIENT_IP_HEADER]: ip,
});

describe('vouchedClientIp (D-140)', () => {
  it('believes the address only with the right secret', () => {
    expect(vouchedClientIp(headers(secret, '198.51.100.7'), secret)).toBe('198.51.100.7');
    expect(vouchedClientIp(headers('x'.repeat(40), '198.51.100.7'), secret)).toBeUndefined();
    expect(vouchedClientIp(headers(secret.slice(1), '198.51.100.7'), secret)).toBeUndefined();
    expect(vouchedClientIp({ [CLIENT_IP_HEADER]: '198.51.100.7' }, secret)).toBeUndefined();
  });

  it('is off without a configured secret, and refuses text that is not an address', () => {
    expect(vouchedClientIp(headers(secret, '198.51.100.7'), undefined)).toBeUndefined();
    expect(vouchedClientIp(headers(secret, '198.51.100.7, 10.0.0.1'), secret)).toBeUndefined();
    expect(vouchedClientIp(headers(secret, 'visitor'), secret)).toBeUndefined();
  });
});
