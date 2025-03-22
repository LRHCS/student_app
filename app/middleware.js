import { NextResponse } from 'next/server'

export async function middleware(req) {
  // Simply pass through all requests without any auth checks
  const res = NextResponse.next()
  return res
}

// Only run middleware on specific paths
export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
} 