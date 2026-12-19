import { contentSecurityPolicy } from './lib/csp.mjs';

// The Content-Security-Policy is static (see lib/csp.mjs): a nonce-based one would make every page render per request.
const securityHeaders = [
  {
    key: 'Content-Security-Policy',
    value: contentSecurityPolicy({ apiUrl: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000/api', dev: process.env.NODE_ENV !== 'production' }),
  },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

// ANALYZE=1 npm run build opens a map of what each page's JavaScript is made of.
export default process.env.ANALYZE === '1' ? (await import('@next/bundle-analyzer')).default({ enabled: true })(config) : config;
