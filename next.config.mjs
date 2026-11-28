import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin();

function contentSecurityPolicy(isDev, frameAncestors = "'none'") {
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self'${isDev ? ' ws:' : ''}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors}`,
  ].join('; ');
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: process.env.CONTAINER_BUILD === 'true' ? 'standalone' : undefined,
  experimental: {
    agentUpgrade: 'security',
  },
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ['pdfkit'],
  async headers() {
    const securityHeaders = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      {
        key: 'Permissions-Policy',
        value: 'camera=(), microphone=(), geolocation=()',
      },
    ];

    // Next injects inline bootstrap scripts, so script-src needs 'unsafe-inline'
    // (a nonce-based policy would force dynamic rendering everywhere). Dev adds
    // 'unsafe-eval' for React's debugging tooling.
    const isDev = process.env.NODE_ENV !== 'production';
    securityHeaders.push({
      key: 'Content-Security-Policy',
      value: contentSecurityPolicy(isDev),
    });

    if (process.env.NODE_ENV === 'production') {
      securityHeaders.push({
        key: 'Strict-Transport-Security',
        value: 'max-age=31536000',
      });
    }

    return [
      { source: '/:path*', headers: securityHeaders },
      {
        source: '/api/tasks/:id/report',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          {
            key: 'Content-Security-Policy',
            value: contentSecurityPolicy(isDev, "'self'"),
          },
        ],
      },
    ];
  },
}

export default withNextIntl(nextConfig);
