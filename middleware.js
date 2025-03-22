import { NextResponse } from 'next/server'

export async function middleware(req) {
  // Simply pass through all requests without any auth checks
  const res = NextResponse.next()
  return res
}

// Apply the middleware to all routes except for static files
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|public/).*)',
  ],
} 