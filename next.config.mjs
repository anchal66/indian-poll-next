/** @type {import('next').NextConfig} */
const firebaseProject = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'indianvotes-app';

const nextConfig = {
  reactStrictMode: true,
  // Serve Firebase's sign-in helper from our own domain (set NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN to the
  // site's domain). Needed for redirect sign-in in browsers that block third-party storage
  // (Safari, Chrome, and the in-app browsers of Instagram/Facebook/WhatsApp).
  async rewrites() {
    return [{ source: '/__/auth/:path*', destination: `https://${firebaseProject}.firebaseapp.com/__/auth/:path*` }];
  },
  async headers() {
    return [
      {
        // Everything except the embeddable widget refuses to be framed by other sites.
        source: '/((?!embed/).*)',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
