import type { NextConfig } from "next";

// output "standalone" = минимальная сборка для Docker-контейнера (Google Cloud Run);
// включается только при сборке Docker-образа (BUILD_STANDALONE=1), чтобы `npm start` работал локально.
// cacheComponents выключен: CRM почти полностью персональная (данные зависят от логина),
// классический динамический рендеринг проще и понятнее (решение 010 в docs/decisions.md).
const nextConfig: NextConfig = {
  output: process.env.BUILD_STANDALONE === "1" ? "standalone" : undefined,
  poweredByHeader: false,
  // Сайт клиента Адама (сборка sites/adam с BASE_PATH=/adam) — статичные страницы из public/adam/.
  async rewrites() {
    return [
      { source: "/adam", destination: "/adam/index.html" },
      { source: "/adam/:path((?!.*\\.).*)", destination: "/adam/:path/index.html" },
      // Сайт OWO Ads (npm run build:ads → public/ads/).
      { source: "/ads", destination: "/ads/index.html" },
      { source: "/ads/:path((?!.*\\.).*)", destination: "/ads/:path/index.html" },
    ];
  },
  async headers() {
    return [
      {
        // Скрипт формы для сайтов клиентов (решение 034): короткий кэш, чтобы исправления доходили быстро.
        source: "/embed/:file*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=300" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Access-Control-Allow-Origin", value: "*" },
        ],
      },
      {
        // Сайт Адама: HTML и скрипты/стили всегда перепроверяются (ссылки на ассеты версионируются ?v=хеш при сборке).
        source: "/adam/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
      },
      {
        source: "/ads/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
