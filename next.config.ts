import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    // Greek is the default language.
    return [{ source: "/", destination: "/el", permanent: false }];
  },
};

export default nextConfig;
