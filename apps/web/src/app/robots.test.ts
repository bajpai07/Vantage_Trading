import { describe, expect, it } from 'vitest';
import { robotsRules } from './robots';

describe('robots.txt rules (D-119)', () => {
  it('disallow everything by default', () => {
    expect(robotsRules(false)).toEqual({ rules: { userAgent: '*', disallow: '/' } });
  });
  it('allow indexing only when asked, and never the API (control)', () => {
    expect(robotsRules(true)).toEqual({
      rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    });
  });
});
