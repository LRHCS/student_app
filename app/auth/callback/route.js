import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

export async function GET(request) {
  try {
    const requestUrl = new URL(request.url)
    const code = requestUrl.searchParams.get('code')

    if (code) {
      const supabase = createRouteHandlerClient({ cookies })
      
      // Exchange the code for a session
      const { error: sessionError } = await supabase.auth.exchangeCodeForSession(code)
      
      if (sessionError) {
        console.error('Session error:', sessionError)
        throw sessionError
      }

      // Get the base URL from the environment or fallback to the request origin
      const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || requestUrl.origin
      
      // After successful authentication, redirect to dashboard with cache-busting
      const dashboardUrl = new URL('/dashboard', baseUrl)
      dashboardUrl.searchParams.set('ts', Date.now().toString())
      
      return NextResponse.redirect(dashboardUrl, {
        // Add headers to prevent caching
        headers: {
          'Cache-Control': 'no-store, max-age=0',
          'Pragma': 'no-cache',
        },
      })
    }
  } catch (error) {
    console.error('Auth callback error:', error)
    // Get the base URL for error redirection
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin
    return NextResponse.redirect(`${baseUrl}/auth/auth-code-error`)
  }

  // If no code is present, redirect to error page
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin
  return NextResponse.redirect(`${baseUrl}/auth/auth-code-error`)
}