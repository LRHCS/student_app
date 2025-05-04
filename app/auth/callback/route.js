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
        .select('subscription_status, trial_end_date, user_basic_info')
        .eq('id', user.id)
        .single()

      const { data: inviteData } = await supabase
        .from('invite_code')
        .select('used_by')
        .contains('used_by', [user.id])

      // Check if trial is still valid
      const today = new Date()
      const trialEndDate = profile?.trial_end_date ? new Date(profile.trial_end_date) : null
      const isTrialActive = profile?.subscription_status === 'trial' && trialEndDate && today < trialEndDate

      // If trial has expired, update user profile
      if (profile?.subscription_status === 'trial' && trialEndDate && today >= trialEndDate) {
        await supabase
          .from('profiles')
          .update({ subscription_status: 'none' })
          .eq('id', user.id)
      }

      // Determine where to redirect based on verification status
      const hasSubscription = 
        profile?.subscription_status === 'active' || 
        profile?.subscription_status === 'invite_code' ||
        isTrialActive

      const hasInviteCode = inviteData && inviteData.length > 0
      const isVerified = hasSubscription || hasInviteCode

      // Get the base URL for redirection
      const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || requestUrl.origin

      // Get the return URL if it exists
      const returnTo = requestUrl.searchParams.get('return_to')
      
      // Check if the return URL is a blog page
      const isBlogPage = returnTo?.includes('/blog/')
      
      // Check if user needs to complete profile setup
      const needsProfileSetup = !profile?.user_basic_info || !Object.values(profile?.user_basic_info || {}).some(value => value)
      
      // Determine redirect URL:
      // 1. If returning to a blog page, go there
      // 2. If user needs to complete profile setup, go to profile setup page
      // 3. Otherwise, follow normal auth flow (dashboard or login)
      const redirectUrl = new URL(
        isBlogPage ? returnTo : 
        (isVerified && needsProfileSetup) ? '/profile-setup' :
        (isVerified ? '/dashboard' : '/login'),
        baseUrl
      )
      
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
    
    // Handle errors by redirecting to login with an error message
    const requestUrl = new URL(request.url)
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || requestUrl.origin
    const redirectUrl = new URL('/login', baseUrl)
    redirectUrl.searchParams.set('error', 'authError')
    
    return NextResponse.redirect(redirectUrl, { status: 302 })
  }
  
  // Default redirect to login if no code provided
  const requestUrl = new URL(request.url)
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || requestUrl.origin
  return NextResponse.redirect(new URL('/login', baseUrl), { status: 302 })
}