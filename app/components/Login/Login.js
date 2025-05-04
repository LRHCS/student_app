'use client'

import { useState } from 'react'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { FaGoogle, FaApple } from 'react-icons/fa'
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
  
  const supabase = createClientComponentClient()
  const { setUser } = useUser()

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
      // Get the return URL if we're coming from a blog page
      const currentPath = window.location.pathname
      const returnTo = currentPath.includes('/blog/') ? currentPath : null
      
      const authResponse = isSignUp 
        ? await supabase.auth.signUp({
            email,
            password,
            options: {
              captchaToken,
              emailRedirectTo: `${getBaseUrl()}/auth/callback${returnTo ? `?return_to=${encodeURIComponent(returnTo)}` : ''}`,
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
              subscription_status: 'none',
              avatar: 'https://ubiajgdnxauaennfuxur.supabase.co/storage/v1/object/public/avatar//default_avatar.jpg'
            })

          if (profileError) {
            setError('Please check your email for the confirmation link')

            setLoading(false)
            return
          }

          setError('Please check your email for the confirmation link')
          setLoading(false)
        }
      } else {
        // For sign in, retrieve user data and call onAuthSuccess
        const { data: { user: secureUser }, error: userError } = await supabase.auth.getUser()
        if (userError) throw userError

        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', secureUser.id)
          .single()

        if (profileError) throw profileError

        const userData = {
          ...secureUser,
          ...profile
        }
        
        setUser(userData)
        
        // Check if user needs to complete profile setup
        const needsProfileSetup = !profile?.user_basic_info || !Object.values(profile?.user_basic_info || {}).some(value => value)
        
        // Pass the profile setup status to onAuthSuccess
        onAuthSuccess(userData, needsProfileSetup)
      }
    } catch (error) {
      console.error('Authentication error:', error)
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleOAuthLogin = async (provider) => {
    if (!captchaToken) {
      setError('Please complete the captcha')
      return
    }

    try {
      setLoading(true)
      
      // Get the return URL if we're coming from a blog page
      const currentPath = window.location.pathname
      const returnTo = currentPath.includes('/blog/') ? currentPath : null
      
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          captchaToken,
          redirectTo: `${getBaseUrl()}/auth/callback${returnTo ? `?return_to=${encodeURIComponent(returnTo)}` : ''}`,
        }
      })
      
      if (error) throw error
    } catch (error) {
      console.error('OAuth error:', error)
      setError(error.message)
      setLoading(false)
    }
  }

  const handleGoogleLogin = () => handleOAuthLogin('google')
  const handleAppleLogin = () => handleOAuthLogin('apple')

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
            {isSignUp ? 'Create your account' : 'Sign in to your account'}
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600">
            {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
            <button
              onClick={() => setIsSignUp(!isSignUp)}
              className="font-medium text-violet-600 hover:text-violet-500"
            >
              {isSignUp ? 'Sign in' : 'Sign up'}
            </button>
          </p>
        </div>
        
        {error && (
          <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded relative" role="alert">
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
                  className="appearance-none rounded-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-t-md focus:outline-none focus:ring-violet-500 focus:border-violet-500 focus:z-10 sm:text-sm"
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
                } focus:outline-none focus:ring-violet-500 focus:border-violet-500 focus:z-10 sm:text-sm`}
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
                className="appearance-none rounded-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-b-md focus:outline-none focus:ring-violet-500 focus:border-violet-500 focus:z-10 sm:text-sm"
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
              className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-violet-600 hover:bg-violet-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-violet-500 disabled:opacity-50"
            >
              {loading ? (
                <span className="flex items-center">
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  {isSignUp ? 'Signing up...' : 'Signing in...'}
                </span>
              ) : (
                isSignUp ? 'Sign up' : 'Sign in'
              )}
            </button>
          </div>
        </form>

        <div className="mt-6">
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-gray-50 text-gray-500">Or continue with</span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <button
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full inline-flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-violet-500"
            >
              <FaGoogle className="h-5 w-5 text-violet-500" />
              <span className="sr-only">Sign in with Google</span>
            </button>

            <button
              onClick={handleAppleLogin}
              disabled={loading}
              className="w-full inline-flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-violet-500"
            >
              <FaApple className="h-5 w-5 text-violet-500" />
              <span className="sr-only">Sign in with Apple</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
