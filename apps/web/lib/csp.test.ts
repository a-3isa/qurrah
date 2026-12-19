import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy } from './csp.mjs';

describe('contentSecurityPolicy', () => {
  const policy = contentSecurityPolicy({ apiUrl: 'https://api.school.eg/api', dev: false });
  const directive = (name: string) => policy.split('; ').find((d) => d.startsWith(`${name} `));

  it('lets the page talk to its own API, and live chat over the matching socket scheme', () => {
    expect(directive('connect-src')).toBe("connect-src 'self' https://api.school.eg wss://api.school.eg");
    expect(directive('img-src')).toBe('img-src \'self\' data: blob: https://api.school.eg');
  });

  it('allows the evaluation Next.js needs in development only', () => {
    expect(directive('script-src')).toBe("script-src 'self' 'unsafe-inline'");
    expect(contentSecurityPolicy({ apiUrl: 'http://localhost:3000/api', dev: true })).toContain("script-src 'self' 'unsafe-inline' 'unsafe-eval'");
    expect(contentSecurityPolicy({ apiUrl: 'http://localhost:3000/api', dev: true })).toContain('ws://localhost:3000');
  });

  it('forbids framing the dashboard and sending forms elsewhere', () => {
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("form-action 'self'");
  });
});
