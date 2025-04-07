import { createMiddlewareClient } from '@supabase/auth-helpers-nextjs'
import { NextResponse } from 'next/server'

export async function middleware(req) {
  const res = NextResponse.next()
  const supabase = createMiddlewareClient({ req, res })

  // Check if we have a session
  const { data: { session } } = await supabase.auth.getSession()

  // If accessing dashboard without auth, redirect to login
  if (req.nextUrl.pathname.startsWith('/dashboard') && !session) {
    return NextResponse.redirect(new URL('/login', req.url))
  }

  // If authenticated and trying to access dashboard, check verification and basic info
  if (req.nextUrl.pathname.startsWith('/dashboard') && session) {
    // Get user's profile
    const { data: profile } = await supabase
      .from('profiles')
      .select('subscription_status, user_basic_info')
      .eq('id', session.user.id)
      .single()

    // Get user's invite code status
    const { data: inviteData } = await supabase
      .from('invite_code')
      .select('used_by')
      .contains('used_by', [session.user.id])

    const hasSubscription = profile?.subscription_status === 'active' || profile?.subscription_status === 'invite_code'
    const hasInviteCode = inviteData && inviteData.length > 0
    const hasBasicInfo = profile?.user_basic_info && Object.values(profile.user_basic_info).some(value => value)

    // If not verified, redirect to login
    if (!hasSubscription && !hasInviteCode) {
      return NextResponse.redirect(new URL('/login', req.url))
    }

    // If verified but no basic info, redirect to profile setup
    if (!hasBasicInfo && !req.nextUrl.pathname.startsWith('/profile-setup')) {
      return NextResponse.redirect(new URL('/profile-setup', req.url))
    }
  }

  return res
}

// Apply the middleware to all routes except for static files
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|public/).*)',
  ],
} 