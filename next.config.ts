import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  reactStrictMode: true,
  poweredByHeader: false,
  allowedDevOrigins: [
    "127.0.0.1",
    "[::1]",
    "jpastack.local",
    "professional.jpastack.local",
    "social.jpastack.local",
    "config.jpastack.local",
    "jpastack.com",
    "professional.jpastack.com",
    "social.jpastack.com",
    "config.jpastack.com",
  ],
  sassOptions: {
    silenceDeprecations: ["legacy-js-api", "import"],
  },
};

export default nextConfig;
