/** @type {import('next').NextConfig} */
// Đọc lúc chạy build (không cache lúc import) để `next build` trong môi trường tái sử dụng
// process vẫn nhận đúng API_SERVER_URL.
const apiServerUrl = () => process.env.API_SERVER_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  // Bind "next start" to 0.0.0.0. Without this Next binds to os.hostname(), which
  // fails to resolve inside Docker containers in some network environments.
  start: '0.0.0.0:3000',
  // Keep `next dev` artifacts separate so running a production build cannot
  // replace chunks currently being served by the development server.
  distDir: process.env.NODE_ENV === 'development' ? '.next-dev' : '.next',
  experimental: {
    // Next.js cắt mọi yêu cầu chuyển tiếp sang API sau 30 giây (mặc định), dù API vẫn
    // đang xử lý — tải ảnh gửi kèm, tải danh sách nhóm từ Zalo, gửi tin hàng loạt trên
    // mạng chậm đều bị cắt ngang và hiện như "máy chủ phản hồi quá lâu"/`ECONNRESET`.
    proxyTimeout: Number(process.env.API_PROXY_TIMEOUT_MS ?? 180000),
  },
  async rewrites() {
    return [
      {
        // Tệp nằm dưới API (ảnh AI gửi, ảnh khách gửi qua Telegram) — đặt trước rule /api.
        source: '/api/uploads/:path*',
        destination: `${apiServerUrl()}/api/uploads/:path*`,
      },
      {
        source: '/api/:path*',
        destination: `${apiServerUrl()}/api/:path*`,
      },
      {
        source: '/uploads/:path*',
        destination: `${apiServerUrl()}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
