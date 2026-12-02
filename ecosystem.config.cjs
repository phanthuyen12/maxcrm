// PM2 process file: chạy MAXCRM trên host (không dùng Docker cho api/web).
// MariaDB + Redis vẫn chạy bằng Docker (docker compose up -d mariadb redis).
//   pm2 start ecosystem.config.cjs
//   pm2 logs maxcrm-api maxcrm-web
//   pm2 save && pm2 startup
const path = require('path');
const fs = require('fs');
const root = __dirname;

// Nạp root .env thành object (không cần thư viện). Các key ở trên vẫn thắng
// vì spread dotenv đặt sau, nhưng giá trị trùng sẽ bị ghi đè bởi cấu hình trên.
const dotenv = {};
for (const line of fs.readFileSync(path.join(root, '.env'), 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
  if (!m || line.trim().startsWith('#')) continue;
  dotenv[m[1]] = m[2].replace(/^["']|["']$/g, '');
}

module.exports = {
  apps: [
    {
      name: 'maxcrm-api',
      // NestJS build: apps/api/dist/main.js (cwd = apps/api để tìm ./uploads và prisma)
      cwd: path.join(root, 'apps/api'),
      script: 'dist/main.js',
      exec_mode: 'fork',
      instances: 1,
      // Socket.IO giữ trạng thái trong RAM -> không chạy cluster nhiều instance.
      autorestart: true,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 4010,
        DATABASE_URL: 'mysql://zalo_crm:MaxcrmDb2026Pass@127.0.0.1:3308/zalo_crm',
        REDIS_HOST: '127.0.0.1',
        REDIS_PORT: 6381,
        JWT_SECRET: '63475d4e48fa6f0b2248a4e22474107f846905544cb281aa1b7dad1439a2f104',
        JWT_EXPIRES_IN: '7d',
        WEB_ORIGIN: 'https://max-crm.aetrading.vn',
        PUBLIC_API_URL: 'https://max-crm.aetrading.vn',
        ZALO_PERSONAL_ENABLED: 'false',
        // Cùng các biến mà container cũ nhận từ root .env (AI, kênh mạng xã hội...).
        ...dotenv,
      },
    },
    {
      name: 'maxcrm-web',
      cwd: path.join(root, 'apps/web'),
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3000 -H 127.0.0.1',
      exec_mode: 'fork',
      instances: 1,
      autorestart: true,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        NEXT_PUBLIC_API_URL: 'https://max-crm.aetrading.vn',
        // Next.js rewrites /api/* -> API chạy cùng host trên cổng 4010.
        API_SERVER_URL: 'http://127.0.0.1:4010',
        API_PROXY_TIMEOUT_MS: 180000,
      },
    },
  ],
};
