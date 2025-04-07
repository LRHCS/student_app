import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

export async function GET(request) {
  try {
    const requestUrl = new URL(request.url)
    const code = requestUrl.searchParams.get('code')
    
    if (code) {
      const cookieStore = cookies()
      const supabase = createRouteHandlerClient({ cookies: () => cookieStore })
      
      // Exchange the code for a session
      await supabase.auth.exchangeCodeForSession(code)
      
      // Get the authenticated user
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      
      if (userError) throw userError
      
      // Check if user has a valid subscription or invite code
      const { data: profile } = await supabase
        .from('profiles')
        .select('subscription_status')
        .eq('id', user.id)
        .single()

      const { data: inviteData } = await supabase
        .from('invite_code')
        .select('used_by')
        .contains('used_by', [user.id])

      // Determine where to redirect based on verification status
      const hasSubscription = profile?.subscription_status === 'active'
      const hasInviteCode = inviteData && inviteData.length > 0
      const isVerified = hasSubscription || hasInviteCode

      // Get the base URL for redirection
      const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || requestUrl.origin
      const redirectUrl = new URL(isVerified ? '/dashboard' : '/login', baseUrl)
      
      // Add timestamp to prevent caching
      redirectUrl.searchParams.set('ts', Date.now().toString())
      
      return NextResponse.redirect(redirectUrl, {
        status: 302,
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          'Pragma': 'no-cache',
        },
      })
    }
  } catch (error) {
    console.error('Auth callback error:', error)
    
    // Get the base URL for error redirection
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin
    const errorUrl = new URL('/login', baseUrl)
    errorUrl.searchParams.set('error', 'auth_callback_failed')
    errorUrl.searchParams.set('ts', Date.now().toString())
    
    return NextResponse.redirect(errorUrl, {
      status: 307,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'Pragma': 'no-cache',
      },
    })
  }

  // If no code is present, redirect to login page with error
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin
  const errorUrl = new URL('/login', baseUrl)
  errorUrl.searchParams.set('error', 'missing_code')
  errorUrl.searchParams.set('ts', Date.now().toString())
  
  return NextResponse.redirect(errorUrl, {
    status: 307,
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'Pragma': 'no-cache',
    },
  })
}