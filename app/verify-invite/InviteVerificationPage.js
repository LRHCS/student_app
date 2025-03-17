'use client'

import { useState, useEffect } from 'react'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { useRouter } from 'next/navigation'
import { FaLock, FaArrowRight, FaKey } from 'react-icons/fa'

// Utility function to create a secure token
function generateSecureToken(userId, timestamp) {
  // Combine user ID and timestamp for uniqueness
  const baseString = `${userId}_${timestamp}_inviteVerified`
  
  // Create a simple hash (in a real app, you might want to use a more secure algorithm)
  let hash = 0
  for (let i = 0; i < baseString.length; i++) {
    const char = baseString.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash // Convert to 32bit integer
  }
  
  // Convert to a randomized-looking string
  const secureToken = btoa(`${hash}_${timestamp}`).replace(/=/g, '')
    .replace(/\+/g, '-').replace(/\//g, '_')
  
  return secureToken
}

// Utility function to store invite verification securely
function storeInviteVerification(userId) {
  if (!userId) return false
  
  try {
    const timestamp = Date.now()
    const token = generateSecureToken(userId, timestamp)
    
    // Store the token and timestamp
    localStorage.setItem('iv_token', token)
    localStorage.setItem('iv_timestamp', timestamp.toString())
    
    return true
  } catch (error) {
    console.error('Error storing verification:', error)
    return false
  }
}

// Utility function to check if invite is verified
function checkInviteVerification(userId) {
  if (!userId) return false
  
  try {
    const storedToken = localStorage.getItem('iv_token')
    const storedTimestamp = localStorage.getItem('iv_timestamp')
    
    if (!storedToken || !storedTimestamp) return false
    
    // Check if the token is valid
    const expectedToken = generateSecureToken(userId, storedTimestamp)
    
    // Verify the token matches and isn't too old (30 days max)
    const isValid = storedToken === expectedToken
    const isNotExpired = Date.now() - parseInt(storedTimestamp, 10) < 30 * 24 * 60 * 60 * 1000
    
    return isValid && isNotExpired
  } catch (error) {
    console.error('Error checking verification:', error)
    return false
  }
}

export default function InviteVerificationPage() {
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [user, setUser] = useState(null)
  
  const router = useRouter()
  const supabase = createClientComponentClient()

  useEffect(() => {
    // Get user info and check verification
    const checkAuth = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      
      if (user) {
        setUser(user)
        
        // Check if already verified using the secure method
        if (checkInviteVerification(user.id)) {
          router.push('/dashboard')
        }
      }
    }
    
    checkAuth()
  }, [router, supabase])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!code.trim()) {
      setError('Please enter an invite code')
      return
    }

    setLoading(true)
    setError(null)

    try {
      // Query the invite_code table to check if the code exists
      const { data, error } = await supabase
        .from('invite_code')
        .select('code, id, used_by, user_count')
        .eq('code', code.trim())
        .single()

      if (error) throw error
      
      if (data && user) {
        // Store the verified status securely
        const stored = storeInviteVerification(user.id)
        
        if (!stored) {
          throw new Error('Failed to store verification status securely')
        }
        
        // Update the invite code usage tracking
        // First, prepare the updated used_by JSONB
        const usedBy = data.used_by || [];
        
        // Only add the user if they're not already in the list
        if (!usedBy.includes(user.id)) {
          usedBy.push(user.id);
          
          // Update the invite code with new usage data
          const { error: updateError } = await supabase
            .from('invite_code')
            .update({
              used_by: usedBy,
              user_count: (data.user_count || 0) + 1,
              last_used_at: new Date().toISOString()
            })
            .eq('id', data.id);
            
          if (updateError) {
            console.error('Warning: Failed to update invite code usage stats:', updateError);
            // We'll continue even if this fails, as the user has been verified
          }
        }
        
        // Set cookie via fetch (won't be http-only but middleware will set the secure one)
        document.cookie = `inviteVerified=true; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax;`
        
        // Set custom header for middleware to detect verification status
        // This will be picked up by middleware.js
        const originalFetch = window.fetch
        window.fetch = function(url, options = {}) {
          const newOptions = { ...options }
          if (!newOptions.headers) {
            newOptions.headers = {}
          }
          
          // Add custom header to all fetch requests
          newOptions.headers = {
            ...newOptions.headers,
            'x-invite-verified': 'true'
          }
          
          return originalFetch(url, newOptions)
        }
        
        // Redirect to dashboard
        router.push('/dashboard')
      } else {
        setError('Invalid invite code. Please try again.')
      }
    } catch (error) {
      console.error('Error verifying invite code:', error)
      setError('Error verifying code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-background-900 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="mx-auto h-20 w-20 rounded-full bg-indigo-100 flex items-center justify-center">
            <FaKey className="h-10 w-10 text-indigo-600" />
          </div>
          <h2 className="mt-6 text-center text-3xl font-extrabold">
            Enter Invitation Code
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600 dark:text-gray-400">
            {user ? `Welcome, ${user.email}! ` : ''}
            Please enter your invitation code to access the platform.
          </p>
        </div>
        
        {error && (
          <div className="bg-red-100 dark:bg-red-900/30 border border-red-400 dark:border-red-700 text-red-700 dark:text-red-400 px-4 py-3 rounded relative" role="alert">
            <span className="block sm:inline">{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          <div className="rounded-md shadow-sm">
            <div className="flex items-center border-2 p-2 rounded-md">
              <FaLock className="text-gray-500 mr-2" />
              <input
                id="invite-code"
                name="invite-code"
                type="text"
                required
                className="appearance-none block w-full px-3 py-2 border-0 text-gray-900 placeholder-gray-500 focus:outline-none focus:z-10 sm:text-sm bg-transparent"
                placeholder="Enter your invitation code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            >
              {loading ? (
                <span className="flex items-center">
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Verifying...
                </span>
              ) : (
                <span className="flex items-center justify-center">
                  Continue to Dashboard
                  <FaArrowRight className="ml-2" />
                </span>
              )}
            </button>
          </div>
        </form>
        
        <div className="mt-6 text-center">
          <p className="text-sm text-gray-500">
            Need an invitation code? Contact your administrator or reach out to support.
          </p>
        </div>
      </div>
    </div>
  )
} 