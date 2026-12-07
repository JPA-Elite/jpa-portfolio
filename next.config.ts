import path from "node:path";
import type { NextConfig } from "next";
import { DEV_ORIGIN_HOSTS } from "./src/constants/site";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  reactStrictMode: true,
  poweredByHeader: false,
  allowedDevOrigins: [...DEV_ORIGIN_HOSTS],
  sassOptions: {
    silenceDeprecations: ["legacy-js-api", "import"],
  },
};

export default nextConfig;
