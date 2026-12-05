import type { NextConfig } from "next";

function localProxyOrigin(
  variable: "GATEWAY_API_URL" | "AI_SERVICE_URL",
  fallback: string,
) {
  const value = process.env[variable]?.trim() || fallback;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${variable} must be a loopback HTTP(S) origin in local mode.`);
  }

  if (
    !["http:", "https:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    url.username || url.password || url.pathname !== "/" || url.search || url.hash
  ) {
    throw new Error(`${variable} must be a loopback HTTP(S) origin in local mode.`);
  }

  return url.origin;
}

const nextConfig: NextConfig = {
  // Keep generated agent instructions out of the local patch worktree.
  agentRules: process.env.DTS_LOCAL_ONLY === "1" ? false : undefined,
  // Standalone output: tạo bản build tự chứa (server.js) để đóng gói Docker image nhỏ gọn.
  output: "standalone",
  async redirects() {
    return [
      {
        source: "/admin/simulations",
        destination: "/admin/simulations/scenarios",
        permanent: false,
      },
      {
        source: "/admin/operations/audit",
        destination: "/admin/audit-logs",
        permanent: false,
      },
      {
        source: "/admin/operations",
        destination: "/admin/audit-logs",
        permanent: false,
      },
    ];
  },
  // API proxy: browser gọi cùng origin (/api/...), Next server proxy sang API Gateway hoặc direct service.
  async rewrites() {
    const localOnly = process.env.NODE_ENV === "development" || process.env.DTS_LOCAL_ONLY === "1";
    const gatewayApi = localOnly
      ? localProxyOrigin("GATEWAY_API_URL", "http://127.0.0.1:8888")
      : process.env.GATEWAY_API_URL || "http://localhost:8888";
    const aiApi = localOnly
      ? localProxyOrigin("AI_SERVICE_URL", "http://127.0.0.1:8091")
      : process.env.AI_SERVICE_URL || "http://103.20.96.85:8091";

    return [
      {
        source: "/api/learning-intelligence/:path*",
        destination: `${aiApi}/api/learning-intelligence/:path*`,
      },
      {
        source: "/api/:path*",
        destination: `${gatewayApi}/api/:path*`,
      },
      {
        source: "/question-images/:path*",
        destination: `${gatewayApi}/question-images/:path*`,
      },
    ];
  },
};

export default nextConfig;
