/** @type {import('next').NextConfig} */
// アプリに同梱するため静的書き出しにする (out/ を Capacitor の webDir に使う)。
// サーバー機能 (API Routes / SSR / middleware) は使えない。
const nextConfig = {
  output: 'export',
  reactStrictMode: true,
  images: { unoptimized: true },
  trailingSlash: true,
}

module.exports = nextConfig
