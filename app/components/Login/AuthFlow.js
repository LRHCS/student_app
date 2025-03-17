'use client'

import { useState, useEffect } from 'react'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { useRouter } from 'next/navigation'
import Login from './Login'
import InviteCode from './InviteCode'

// Utility function to check if invite is verified (must match the one in InviteVerificationPage.js)
function checkInviteVerification(userId) {
  if (!userId || typeof window === 'undefined') return false
  
  try {
    const storedToken = localStorage.getItem('iv_token')
    const storedTimestamp = localStorage.getItem('iv_timestamp')
    
    if (!storedToken || !storedTimestamp) return false
    
    // Recreate the expected token for verification
    const baseString = `${userId}_${storedTimestamp}_inviteVerified`
    
    // Create hash (must match the algorithm in InviteVerificationPage.js)
    let hash = 0
    for (let i = 0; i < baseString.length; i++) {
      const char = baseString.charCodeAt(i)
      hash = ((hash << 5) - hash) + char
      hash = hash & hash // Convert to 32bit integer
    }
    
    // Create the expected token
    const expectedToken = btoa(`${hash}_${storedTimestamp}`).replace(/=/g, '')
      .replace(/\+/g, '-').replace(/\//g, '_')
    
    // Verify the token matches and isn't too old (30 days max)
    const isValid = storedToken === expectedToken
    const isNotExpired = Date.now() - parseInt(storedTimestamp, 10) < 30 * 24 * 60 * 60 * 1000
    
    return isValid && isNotExpired
  } catch (error) {
    console.error('Error checking verification:', error)
    return false
  }
}

export default function AuthFlow() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isInviteVerified, setIsInviteVerified] = useState(false)
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState(null)
  
  const router = useRouter()
  const supabase = createClientComponentClient()

  useEffect(() => {
    const checkAuth = async () => {
      setLoading(true)
      
      // Check authentication status
      const { data: { session } } = await supabase.auth.getSession()
      
      if (session) {
        setIsAuthenticated(true)
        setUser(session.user)
        
        // Check if invite code has been verified securely
        const inviteVerified = checkInviteVerification(session.user.id)
        setIsInviteVerified(inviteVerified)
        
        // If already authenticated and invite verified, redirect to dashboard
        if (inviteVerified) {
          router.push('/dashboard')
        }
      }
      
      setLoading(false)
    }
    
    checkAuth()
  }, [router, supabase])

  const handleAuthSuccess = (userData) => {
    setIsAuthenticated(true)
    setUser(userData)
  }

  const handleInviteVerified = () => {
    setIsInviteVerified(true)
    router.push('/dashboard')
  }

  // Show loading state
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 dark:bg-background-900">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600 mb-4"></div>
        <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200">Loading...</h2>
      </div>
    )
  }

  // If not authenticated, show login
  if (!isAuthenticated) {
    return <Login onAuthSuccess={handleAuthSuccess} />
  }
  
  // If authenticated but not invite verified, show invite code verification
  if (isAuthenticated && !isInviteVerified) {
    return <InviteCode onVerified={handleInviteVerified} />
  }
  
  // This should not happen, but just in case
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 dark:bg-background-900">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600 mb-4"></div>
      <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200">Redirecting to dashboard...</h2>
    </div>
  )
} 