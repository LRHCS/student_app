import { createMiddlewareClient } from '@supabase/auth-helpers-nextjs'
import { NextResponse } from 'next/server'

export async function middleware(req) {
  const res = NextResponse.next()
  const supabase = createMiddlewareClient({ req, res })
  
  // Check if the user is authenticated
  const { data: { session } } = await supabase.auth.getSession()
  
  // Get the current path
  const path = req.nextUrl.pathname

  // Paths that don't need authentication or invite verification
  const publicPaths = ['/', '/login', '/auth/callback']
  
  // Check if the current path is public
  const isPublicPath = publicPaths.some(publicPath => 
    path === publicPath || path.startsWith(publicPath + '/')
  )
  
  // If it's a public path, allow access
  if (isPublicPath) {
    return res
  }
  
  // If no session, redirect to login
  if (!session) {
    const redirectUrl = new URL('/login', req.url)
    return NextResponse.redirect(redirectUrl)
  }
  
  // For authenticated paths, check for invitation status using cookies
  // This provides a server-side check in addition to the client-side localStorage check
  const { cookies } = req
  const inviteVerified = cookies.get('inviteVerified')?.value === 'true'
  
  // Special path for invite code verification (allow access even without verification)
  if (path === '/verify-invite') {
    return res
  }
  
  // If not invite verified, redirect to invite verification
  if (!inviteVerified) {
    // Check local storage value from the request headers (custom header set by client)
    const localStorageInviteVerified = req.headers.get('x-invite-verified') === 'true'
    
    if (!localStorageInviteVerified) {
      const redirectUrl = new URL('/verify-invite', req.url)
      return NextResponse.redirect(redirectUrl)
    }
    
    // If localStorage has verification but no cookie, set the cookie
    const response = NextResponse.next()
    response.cookies.set('inviteVerified', 'true', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30, // 30 days
      path: '/'
    })
    
    return response
  }
  
  return res
}

// Apply the middleware to all routes except for static files
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|public/).*)',
  ],
} 