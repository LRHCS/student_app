import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

export async function GET(request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')

  if (code) {
    const supabase = createRouteHandlerClient({ cookies })
    await supabase.auth.exchangeCodeForSession(code)
    
    // Get the base URL from the environment or fallback to the request origin
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || requestUrl.origin
    
    // After successful authentication, redirect to dashboard
    return NextResponse.redirect(`${baseUrl}/dashboard`)
  }

  // Redirect to error page using the same base URL logic
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || requestUrl.origin
  return NextResponse.redirect(`${baseUrl}/auth/auth-code-error`)
}