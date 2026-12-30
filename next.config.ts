import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  // Lets the dev server serve HMR/JS assets to requests coming from this machine's LAN IP —
  // needed to test the booking flow from a phone on the same network (CLAUDE.md's mobile QA
  // requirement). Without this, pages load but never hydrate, so nothing on the page responds.
  allowedDevOrigins: ['192.168.1.138', '192.168.1.46'],

  // The Bookings page was retired in the admin redesign: its job moved to Schedule → a class's
  // roster page. Old links (and bookmarks) still land somewhere sensible.
  async redirects() {
    return [
      {
        source: '/dashboard/bookings',
        has: [{ type: 'query', key: 'occurrence', value: '(?<occ>[0-9a-fA-F-]{36})' }],
        destination: '/dashboard/occurrences/:occ',
        permanent: true,
      },
      { source: '/dashboard/bookings', destination: '/dashboard/schedule', permanent: true },
    ]
  },

  // Who may put our pages in an iframe. Only the website widget (/embed/…, loaded by
  // public/widget.js on studios' own sites) may be framed by anyone; everything else — dashboard,
  // login, payments — only by ourselves, which stops clickjacking.
  async headers() {
    return [
      { source: '/embed/:path*', headers: [{ key: 'Content-Security-Policy', value: 'frame-ancestors *' }] },
      { source: '/((?!embed/).*)', headers: [{ key: 'Content-Security-Policy', value: "frame-ancestors 'self'" }] },
    ]
  },

  images: {
    // Studio logos, banners, class and teacher photos all live in the Supabase Storage bucket.
    remotePatterns: [
      { protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' },
    ],
  },
};

// Sentry: uploads source maps at build time so error reports show our real code, not minified
// bundles. Needs SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT in Vercel; without them the build
// still succeeds, just without readable stack traces. The runtime side is in instrumentation*.ts.
export default withSentryConfig(nextConfig, {
  silent: !process.env.CI,
  widenClientFileUpload: true,
  // We only report errors, so leave the performance tracing and debug logging code out of what
  // every visitor downloads.
  bundleSizeOptimizations: { excludeTracing: true, excludeDebugStatements: true },
});
