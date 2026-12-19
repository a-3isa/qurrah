// The Content-Security-Policy of the dashboard. It is static, not nonce-based: a nonce would make every
// Next.js page render on each request. Inline scripts stay allowed (Next.js writes them into every page),
// but scripts from other sites, data sent anywhere but the API, and framing are blocked.
export function contentSecurityPolicy({ apiUrl, dev }) {
  const api = new URL(apiUrl);
  const ws = `${api.protocol === 'https:' ? 'wss:' : 'ws:'}//${api.host}`;
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${api.origin}`,
    "font-src 'self'",
    `connect-src 'self' ${api.origin} ${ws}`,
    `frame-src 'self' blob: ${api.origin}`,
    'object-src blob:',
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}
