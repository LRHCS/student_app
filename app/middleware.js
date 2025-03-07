import { createMiddlewareClient } from '@supabase/auth-helpers-nextjs'
import { NextResponse } from 'next/server'

export async function middleware(req) {
  const res = NextResponse.next()
  const supabase = createMiddlewareClient({ req, res })

  // Refresh session if expired
  const { data: { session } } = await supabase.auth.getSession()

  // Get the pathname from the URL
  const { pathname } = req.nextUrl

  // Public routes that don't require authentication
  const publicRoutes = [
    '/login',
    '/',
    '/auth/callback',
    '/auth/auth-code-error',
    '/privacy',
    '/terms'
  ]

  // Check if the current route is public
  const isPublicRoute = publicRoutes.some(route => 
    pathname === route || pathname.startsWith('/auth/')
  )

  // Handle authentication redirects
  if (!session && !isPublicRoute) {
    // Not authenticated and trying to access protected route - redirect to login
    const redirectUrl = new URL('/login', req.url)
    
    // Add cache-busting timestamp to prevent caching issues
    redirectUrl.searchParams.set('ts', Date.now().toString())
    
    return NextResponse.redirect(redirectUrl, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'Pragma': 'no-cache',
      },
    })
  } else if (session && (pathname === '/login' || pathname === '/')) {
    // Authenticated but on login page or landing page - redirect to dashboard
    const redirectUrl = new URL('/dashboard', req.url)
    
    // Add cache-busting timestamp
    redirectUrl.searchParams.set('ts', Date.now().toString())
    
    return NextResponse.redirect(redirectUrl, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'Pragma': 'no-cache',
      },
    })
  }

  return res
}

// Only run middleware on specific paths
export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
} 