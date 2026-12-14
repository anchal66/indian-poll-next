/** @type {import('next').NextConfig} */
const firebaseProject = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'indianvotes-app';
const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || `${firebaseProject}.firebaseapp.com`;
const isDev = process.env.NODE_ENV !== 'production';
const useEmulator = process.env.NEXT_PUBLIC_FIREBASE_EMULATOR === 'true';

// Content Security Policy: scripts, connections and frames are limited to this site, Firebase and
// Google sign-in, so injected markup can't load or talk to anything else.
// Images may come from any https URL because poll creators can use image links.
const csp = (frameAncestors) =>
  [
    "default-src 'self'",
    `script-src 'self' https://apis.google.com https://www.gstatic.com${isDev ? " 'unsafe-eval' 'unsafe-inline'" : ''}`,
    // MUI/Emotion injects <style> tags at runtime.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: https:${useEmulator ? ' http://127.0.0.1:9199' : ''}`,
    "font-src 'self' data:",
    [
      "connect-src 'self'",
      'https://*.googleapis.com',
      `https://${authDomain}`,
      // Account functions (delete account, download data) — Cloud Functions in Mumbai.
      `https://asia-south1-${firebaseProject}.cloudfunctions.net`,
      'https://www.google.com',
      ...(useEmulator ? ['http://127.0.0.1:9099', 'http://127.0.0.1:8080', 'http://127.0.0.1:9199', 'http://127.0.0.1:5001', 'ws://127.0.0.1:8080'] : []),
      ...(isDev ? ['ws://localhost:*', 'http://localhost:*'] : []),
    ].join(' '),
    `frame-src 'self' https://${authDomain} https://accounts.google.com https://www.google.com`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors}`,
    ...(isDev || useEmulator ? [] : ['upgrade-insecure-requests']),
  ].join('; ');

const commonHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
  ...(isDev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000' }]),
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The JPEG share-image function reads these fonts from disk.
  outputFileTracingIncludes: { '/api/og-jpg/[url]': ['./src/assets/fonts/**'] },
  // Serve Firebase's sign-in helper from our own domain (set NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN to the
  // site's domain). Needed for redirect sign-in in browsers that block third-party storage
  // (Safari, Chrome, and the in-app browsers of Instagram/Facebook/WhatsApp).
  async rewrites() {
    return [{ source: '/__/auth/:path*', destination: `https://${firebaseProject}.firebaseapp.com/__/auth/:path*` }];
  },
  async headers() {
    return [
      {
        // Everything except Firebase's sign-in helper and the embeddable widget refuses to be framed by other sites.
        source: '/((?!embed/|__/auth/).*)',
        headers: [
          ...commonHeaders,
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Content-Security-Policy', value: csp("'self'") },
        ],
      },
      {
        // The embeddable widget may be placed on any website.
        source: '/embed/:path*',
        headers: [...commonHeaders, { key: 'Content-Security-Policy', value: csp('*') }],
      },
    ];
  },
};

export default nextConfig;
