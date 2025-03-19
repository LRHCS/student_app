import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

export async function GET(request) {
  try {
    const requestUrl = new URL(request.url)
    const code = requestUrl.searchParams.get('code')

    if (code) {
      // Create a new Supabase client with cookies
      const supabase = createRouteHandlerClient({ cookies })
      
      // Exchange the code for a session
      const { error: sessionError } = await supabase.auth.exchangeCodeForSession(code)
      
      if (sessionError) {
        console.error('Session error:', sessionError)
        throw sessionError
      }

      // Get the base URL from the environment or fallback to the request origin
      const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || requestUrl.origin
      
      // After successful authentication, redirect to dashboard with strong cache-busting
      const dashboardUrl = new URL('/dashboard', baseUrl)
      
      // Add multiple cache-busting parameters
      dashboardUrl.searchParams.set('ts', Date.now().toString())
      dashboardUrl.searchParams.set('auth', 'true')
      dashboardUrl.searchParams.set('_', Math.random().toString(36).substring(2, 15))
      dashboardUrl.searchParams.set('cleanup', 'true') // Flag to trigger cleanup script
      
      // Return with a 307 Temporary Redirect status code and strong cache prevention headers
      return NextResponse.redirect(dashboardUrl, {
        status: 307, // Temporary Redirect to ensure proper handling across browsers
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
          'Pragma': 'no-cache',
          'Expires': '0',
          'Surrogate-Control': 'no-store',
          'X-Redirect-Info': 'CallbackSuccessful',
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