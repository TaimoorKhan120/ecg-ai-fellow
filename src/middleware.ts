import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const JWT_SECRET = () =>
  new TextEncoder().encode(
    process.env.JWT_SECRET || 'fallback-dev-secret-change-in-production-!!!'
  );

const PUBLIC_PATHS = ['/', '/api/auth/login'];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Always allow public paths and Next.js internals
  if (
    PUBLIC_PATHS.includes(pathname) ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/icons') ||
    pathname.startsWith('/manifest') ||
    pathname.startsWith('/favicon')
  ) {
    // If already logged in and hitting login page → redirect to dashboard
    if (pathname === '/') {
      const token = request.cookies.get('ecg_token')?.value;
      if (token) {
        try {
          await jwtVerify(token, JWT_SECRET());
          return NextResponse.redirect(new URL('/dashboard', request.url));
        } catch {
          // Token invalid — let them through to login
        }
      }
    }
    return NextResponse.next();
  }

  // Protected routes — check token
  const token = request.cookies.get('ecg_token')?.value;
  if (!token) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  try {
    const { payload } = await jwtVerify(token, JWT_SECRET());

    // Admin-only routes
    if (
      pathname.startsWith('/admin') ||
      pathname.startsWith('/api/admin')
    ) {
      if (payload.role !== 'admin') {
        if (pathname.startsWith('/api/')) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
        return NextResponse.redirect(new URL('/dashboard', request.url));
      }
    }

    return NextResponse.next();
  } catch {
    const response = NextResponse.redirect(new URL('/', request.url));
    response.cookies.delete('ecg_token');
    return response;
  }
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
