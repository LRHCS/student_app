'use client'

import { useState, useEffect } from 'react'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { useRouter } from 'next/navigation'
import { FaGoogle, FaApple } from '../../config/icons'
import Captcha from './captcha'
import { useUser } from '../../contexts/UserContext'
import { createHash } from 'crypto'

const getBaseUrl = () => {
  if (typeof window !== 'undefined') {
    return process.env.NEXT_PUBLIC_SITE_URL || window.location.origin
  }
  return process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
}

export default function Login({ onAuthSuccess }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [captchaToken, setCaptchaToken] = useState(null)
  const [isSignUp, setIsSignUp] = useState(false)
  const [redirecting, setRedirecting] = useState(false)

  const router = useRouter()
  const supabase = createClientComponentClient()
  const { setUser } = useUser()

  // Check if user is already authenticated on component mount
  useEffect(() => {
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (session && !onAuthSuccess) {
        setRedirecting(true)
        router.push('/dashboard')
      } else if (session && onAuthSuccess) {
        // If we're in the AuthFlow, let it handle the redirect
        onAuthSuccess(session.user)
      }
    }
    
    checkSession()
    
    // Clean up any ongoing authentication process on unmount
    return () => {
      if (window.authTimeoutId) {
        clearTimeout(window.authTimeoutId)
        window.authTimeoutId = null
      }
      // Remove the auth in progress flag
      sessionStorage.removeItem('auth_in_progress')
    }
  }, [router, supabase, onAuthSuccess])

  // Handle successful authentication
  const handleAuthSuccess = async (userData) => {
    try {
      setRedirecting(true)
      
      // Set user in context
      if (userData) {
        setUser(userData)
      }
      
      // If we're in the AuthFlow, let it handle the redirect
      if (onAuthSuccess) {
        onAuthSuccess(userData)
        return
      }
      
      // Otherwise, handle the redirect ourselves
      // Add cache busting to prevent stale redirects
      const dashboardUrl = new URL('/dashboard', getBaseUrl())
      dashboardUrl.searchParams.set('ts', Date.now().toString())
      dashboardUrl.searchParams.set('auth', 'true')
      dashboardUrl.searchParams.set('_', Math.random().toString(36).substring(2, 15))
      
      // Force a hard navigation instead of client-side navigation
      window.location.href = dashboardUrl.toString()
    } catch (error) {
      console.error('Redirection error:', error)
      setError('Authentication successful but redirection failed. Please try again.')
      setRedirecting(false)
    }
  }

  const handleEmailAuth = async (e) => {
    e.preventDefault()
    
    if (!captchaToken) {
      setError('Please complete the captcha')
      return
    }

    if (isSignUp && (!fullName || !fullName.trim())) {
      setError('Please enter your full name')
      return
    }

    setLoading(true)
    setError(null)
    
    try {
      const authResponse = isSignUp 
        ? await supabase.auth.signUp({
            email,
            password,
            options: {
              captchaToken,
              emailRedirectTo: `${getBaseUrl()}/auth/callback?next=/dashboard`,
            }
          })
        : await supabase.auth.signInWithPassword({
            email,
            password,
            options: {
              captchaToken,
            }
          })

      if (authResponse.error) throw authResponse.error

      // Hash password for storage
      const hashedPassword = createHash('sha256').update(password).digest('hex')
      
      if (isSignUp) {
        // Create profile after successful signup
        if (authResponse.data?.user) {
          const { error: profileError } = await supabase
            .from('profiles')
            .insert({
              id: authResponse.data.user.id,
              email: authResponse.data.user.email,
              created_at: new Date().toISOString(),
              display_name: fullName,
              password: hashedPassword,
              avatar_url: 'https://ubiajgdnxauaennfuxur.supabase.co/storage/v1/object/public/avatar//default_avatar.jpg'
            })

          if (profileError) {
            console.error('Error creating profile:', profileError)
            setError('Account created but profile setup failed. Please contact support.')
            setLoading(false)
            return
          }

          // Set user data for context
          const userData = {
            ...authResponse.data.user,
            display_name: fullName,
            avatar: 'https://ubiajgdnxauaennfuxur.supabase.co/storage/v1/object/public/avatar//default_avatar.jpg',
            password: hashedPassword
          }
          
          setError('Please check your email for the confirmation link')
          setLoading(false)
        }
      } else {
        // For sign in, retrieve a secure user object
        const { data: { user: secureUser }, error: userError } = await supabase.auth.getUser();
        if (userError) {
          console.error('Error getting secure user:', userError);
          throw userError;
        }

        // Fetch existing profile using secure user id
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', secureUser.id)
          .single();

        if (profileError) {
          console.error('Error fetching profile:', profileError);
          throw profileError;
        }

        // Combine user data for context update and redirection
        const userData = {
          ...secureUser,
          ...profile
        };
        
        await handleAuthSuccess(userData);
      }
    } catch (error) {
      console.error('Authentication error:', error);
      setError(error.message);
      setLoading(false);
    }
  }

  const handleOAuthLogin = async (provider) => {
    if (!captchaToken) {
      setError('Please complete the captcha')
      return
    }

    try {
      setLoading(true)
      
      // Set a flag in sessionStorage to track authentication state
      sessionStorage.setItem('auth_in_progress', 'true')
      
      // Create a timeout to clean up if auth takes too long
      const authTimeoutId = setTimeout(() => {
        // If we're still on this page after timeout, auth was likely canceled
        if (sessionStorage.getItem('auth_in_progress') === 'true') {
          sessionStorage.removeItem('auth_in_progress')
          setLoading(false)
          setError('Authentication timed out. Please try again.')
        }
      }, 120000) // 2 minute timeout
      
      // Store the timeout ID so it can be cleared on unmount
      window.authTimeoutId = authTimeoutId
      
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          captchaToken,
          redirectTo: `${getBaseUrl()}/auth/callback`,
          queryParams: {
            next: '/dashboard',
            // Add a timestamp to prevent caching issues
            _: Date.now().toString()
          }
        }
      });
      
      if (error) throw error;
      
      // For OAuth flows, we don't need to do anything else here
      // as the redirect will be handled by Supabase, and the callback
      // route will complete the process
    } catch (error) {
      // Clean up on error
      sessionStorage.removeItem('auth_in_progress')
      if (window.authTimeoutId) {
        clearTimeout(window.authTimeoutId)
        window.authTimeoutId = null
      }
      
      console.error('OAuth error:', error);
      setError(error.message);
      setLoading(false);
    }
  }

  // Update the OAuth handlers to use the new function
  const handleGoogleLogin = () => handleOAuthLogin('google')
  const handleAppleLogin = () => handleOAuthLogin('apple')

  if (redirecting) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 dark:bg-background-900">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600 mb-4"></div>
        <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200">Redirecting...</h2>
        <p className="text-gray-600 dark:text-gray-400 mt-2">Please wait while we set up your session.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-background-900 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold ">
            {isSignUp ? 'Create your account' : 'Sign in to your account'}
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600 dark:text-gray-400">
            {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
            <button
              onClick={() => setIsSignUp(!isSignUp)}
              className="font-medium text-blue-600 hover:text-primary-500 dark:hover:text-primary-300"
            >
              {isSignUp ? 'Sign in' : 'Sign up'}
            </button>
          </p>
        </div>
        
        {error && (
          <div className="bg-red-100 dark:bg-red-900/30 border border-red-400 dark:border-red-700 text-red-700 dark:text-red-400 px-4 py-3 rounded relative" role="alert">
            <span className="block sm:inline">{error}</span>
          </div>
        )}

        <form onSubmit={handleEmailAuth} className="mt-8 space-y-6">
          <div className="rounded-md shadow-sm -space-y-px">
            {isSignUp && (
              <div>
                <label htmlFor="full-name" className="sr-only">
                  Full Name
                </label>
                <input
                  id="full-name"
                  name="full_name"
                  type="text"
                  autoComplete="name"
                  required
                  className="appearance-none rounded-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-t-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 focus:z-10 sm:text-sm"
                  placeholder="Full Name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
            )}
            <div>
              <label htmlFor="email-address" className="sr-only">
                Email address
              </label>
              <input
                id="email-address"
                name="email"
                type="email"
                autoComplete="email"
                required
                className={`appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 ${
                  isSignUp ? 'rounded-none' : 'rounded-t-md'
                } focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 focus:z-10 sm:text-sm`}
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="password" className="sr-only">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                required
                className="appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-b-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 focus:z-10 sm:text-sm"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <Captcha setCaptchaToken={setCaptchaToken} />

          <div>
            <button
              type="submit"
              disabled={loading}
              className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            >
              {loading ? (isSignUp ? 'Signing up...' : 'Signing in...') : (isSignUp ? 'Sign up' : 'Sign in')}
            </button>
          </div>
        </form>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-300" />
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-2 bg-gray-50 text-gray-500">Or continue with</span>
          </div>
        </div>

        <div className="mt-6 space-y-2">
          <button
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full flex items-center gap-2 justify-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            <FaGoogle />
            Sign in with Google
          </button>

          <button
            onClick={handleAppleLogin}
            disabled={loading}
            className="w-full flex items-center gap-2 justify-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            <FaApple className="text-xl" />
            Sign in with Apple
          </button>
        </div>
      </div>
    </div>
  )
}
