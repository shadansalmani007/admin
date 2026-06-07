import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

function normalizeBasePath(basePath = "/") {
  const withLeadingSlash = basePath.startsWith("/") ? basePath : `/${basePath}`;
  return withLeadingSlash.endsWith("/") ? withLeadingSlash : `${withLeadingSlash}/`;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const appBasePath = normalizeBasePath(env.VITE_APP_BASE_PATH || "/");
  const proxyTarget = env.VITE_API_PROXY_TARGET || "http://localhost:5000";
  const proxyTargetOrigin = new URL(proxyTarget).origin;
  const devServerPort = Number(env.PORT || 5173);

  return {
    base: appBasePath,
    plugins: [react()],
    server: {
      host: "0.0.0.0",
      port: Number.isFinite(devServerPort) ? devServerPort : 5173,
      proxy: {
        "/api": {
          target: proxyTarget,
          changeOrigin: true,
          configure: (proxy) => {
            proxy.on("proxyReq", (proxyReq) => {
              // Keep local dev requests same-origin from the browser's point of view
              // and avoid forwarding an Origin header the backend rejects.
              proxyReq.removeHeader("origin");
              proxyReq.setHeader("origin", proxyTargetOrigin);
            });
          },
        },
      },
    },
  };
});
