import type { NextConfig } from "next";

const siteEnvironment = process.env.RELLO_SITE_ENVIRONMENT;
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

if (!siteEnvironment || !siteUrl) {
  throw new Error(
    "RELLO_SITE_ENVIRONMENT and NEXT_PUBLIC_SITE_URL are required.",
  );
}

if (
  siteEnvironment === "production" &&
  siteUrl.replace(/\/$/, "") !== "https://www.rello.online"
) {
  throw new Error(
    "Production NEXT_PUBLIC_SITE_URL must be https://www.rello.online.",
  );
}

// Report-only until a few days pass with no violations in the browser console, then
// rename the header to Content-Security-Policy to enforce it
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://accounts.google.com/gsi/client https://va.vercel-scripts.com`,
  "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  "img-src 'self' data: blob: https://*.amazonaws.com https://images.unsplash.com https://*.googleusercontent.com",
  "media-src 'self' blob: https://*.amazonaws.com",
  "connect-src 'self' https://*.amazonaws.com https://accounts.google.com/gsi/",
  "frame-src https://accounts.google.com/gsi/ https://my.matterport.com",
  "worker-src 'self' blob:",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  // Enforced on its own because report-only ignores frame-ancestors
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "Content-Security-Policy-Report-Only", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value:
      "camera=(self), microphone=(self), geolocation=(self), payment=(), usb=(), browsing-topics=()",
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers:
          siteEnvironment === "staging"
            ? [
                ...securityHeaders,
                { key: "X-Robots-Tag", value: "noindex, nofollow" },
              ]
            : securityHeaders,
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/tenant/browse",
        destination: "/browse",
        permanent: true,
      },
      {
        source: "/marketing",
        destination: "/",
        permanent: true,
      },
      // Rello has launched; old waitlist links land on the home page
      {
        source: "/waitlist",
        destination: "/",
        permanent: true,
      },
      {
        source: "/marketing/waitlist",
        destination: "/",
        permanent: true,
      },
      // Paths the backend has put in notifications and emails, which have no page of their own
      {
        source: "/tenant/dashboard",
        destination: "/tenant/bookings",
        permanent: false,
      },
      {
        source: "/tenant/listings",
        destination: "/tenant/bookings",
        permanent: false,
      },
      {
        source: "/landlord/listings",
        destination: "/landlord/dashboard",
        permanent: false,
      },
      {
        source: "/agent/listings",
        destination: "/agent/dashboard",
        permanent: false,
      },
      {
        source: "/admin/listings",
        destination: "/admin/dashboard",
        permanent: false,
      },
      {
        source: "/admin/verify",
        destination: "/admin/dashboard",
        permanent: false,
      },
    ];
  },
  images: {
    // Local uploads resolve to a private address, so development serves them directly.
    // Production keeps the optimizer and its private-network protection enabled.
    unoptimized: process.env.NODE_ENV === "development",
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "**.amazonaws.com",
      },
      {
        protocol: "http",
        hostname: "localhost",
        pathname: "/uploads/**",
      },
    ],
  },
};

export default nextConfig;
