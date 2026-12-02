import { NextRequest, NextResponse } from 'next/server';

export function middleware(req: NextRequest) {
  const token = req.cookies.get('access_token')?.value;
  const isLoginPage = req.nextUrl.pathname.startsWith('/login');

  if (!token && !isLoginPage) {
    const url = new URL('/login', req.url);
    url.searchParams.set('from', req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  // Phải loại trừ cả `_next/image`: Route Handler `/_next/image?url=%2Fmaxcrm-logo.png`
  // được xử lý qua middleware, nên ảnh logo (sidebar, màn hình đăng nhập) bị đá về
  // /login và hiện thành ảnh vỡ trên các trang dashboard.
  matcher: ['/((?!api|_next|favicon.ico|maxcrm-logo\\.png).*)'],
};
