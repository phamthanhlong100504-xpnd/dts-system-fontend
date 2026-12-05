import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
        source: "/admin/simulations/scenarios/banks",
        destination: "/admin/simulations/scenarios",
        permanent: false,
      },
      {
        source: "/admin/simulations/scenarios/chapters/:path*",
        destination: "/admin/simulations/scenarios",
        permanent: false,
      },
      {
        source: "/admin/simulations/exam-sets/draft/:draftId",
        destination: "/admin/simulations/exam-sets",
        permanent: false,
      },
      {
        source: "/admin/simulations/settings",
        destination: "/admin/simulations/exam-sets",
        permanent: false,
      },
      ...["/admin/system-monitoring", "/admin/audit-logs", "/admin/operations", "/admin/operations/audit"].map(source => ({
        source,
        destination: "/admin/reports",
        permanent: false,
      })),
    ];
  },
  // API proxy: browser gọi cùng origin (/api/...), Next server proxy sang API Gateway hoặc direct service.
  async rewrites() {
    const gatewayApi = process.env.GATEWAY_API_URL || "http://localhost:8888";
    const aiApi = process.env.AI_SERVICE_URL || "http://103.20.96.85:8091";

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
