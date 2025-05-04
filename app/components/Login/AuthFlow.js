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
  const [isVerified, setIsVerified] = useState(false)
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState(null)
  const [initialCheckDone, setInitialCheckDone] = useState(false)
  
  const router = useRouter()
  const supabase = createClientComponentClient()

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        
        if (user) {
          setIsAuthenticated(true)
          setUser(user)
          
          const { data: profile } = await supabase
            .from('profiles')
            .select('subscription_status, trial_end_date, user_basic_info, onboarding_completed')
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
          
          // Update profile status if trial has expired
          if (profile?.subscription_status === 'trial' && trialEndDate && today >= trialEndDate) {
            await supabase
              .from('profiles')
              .update({ subscription_status: 'none' })
              .eq('id', user.id)
          }
          
          // Check if user needs to complete profile setup
          const needsProfileSetup = !profile?.user_basic_info || 
            !Object.values(profile?.user_basic_info || {}).some(value => value)
          
          const hasSubscription = 
            profile?.subscription_status === 'active' || 
            profile?.subscription_status === 'invite_code' ||
            isTrialActive

          const hasInviteCode = inviteData && inviteData.length > 0
          
          if (hasSubscription || hasInviteCode) {
            setIsVerified(true)
            
            // If onboarding is not completed, go to onboarding
            if (profile?.onboarding_completed === false) {
              router.push('/onboarding')
            }
            // If user needs to complete profile setup, redirect to theme selection first
            else if (needsProfileSetup) {
              // Reset onboarding status
              await supabase
                .from('profiles')
                .update({ onboarding_completed: false })
                .eq('id', user.id)
                
              router.push('/onboarding/theme')
            }
          } else {
            setIsVerified(false)
          }
        }
      } catch (error) {
        console.error('Error checking auth status:', error)
        setIsAuthenticated(false)
        setIsVerified(false)
      } finally {
        setLoading(false)
        setInitialCheckDone(true)
      }
    }
  
    checkAuth()
  }, [router, supabase])
  

  const handleAuthSuccess = async (userData, needsProfileSetup) => {
    setIsAuthenticated(true)
    setUser(userData)
    
    // Check verification status after successful auth
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('subscription_status, trial_end_date, user_basic_info')
        .eq('id', userData.id)
        .single()

      const { data: inviteData } = await supabase
        .from('invite_code')
        .select('used_by')
        .contains('used_by', [userData.id])

      // Check if trial is still valid
      const today = new Date()
      const trialEndDate = profile?.trial_end_date ? new Date(profile.trial_end_date) : null
      const isTrialActive = profile?.subscription_status === 'trial' && trialEndDate && today < trialEndDate

      const hasSubscription = 
        profile?.subscription_status === 'active' || 
        profile?.subscription_status === 'invite_code' ||
        isTrialActive

      const hasInviteCode = inviteData && inviteData.length > 0
      
      // Check if user needs to complete profile setup
      const userNeedsProfileSetup = needsProfileSetup || 
        !profile?.user_basic_info || 
        !Object.values(profile?.user_basic_info || {}).some(value => value)
      
      if (hasSubscription || hasInviteCode) {
        setIsVerified(true)
        
        // If user is verified but needs profile setup, redirect to theme selection first
        if (userNeedsProfileSetup) {
          router.push('/onboarding/theme')
        }
      } else {
        // If this is a new user without a subscription or invite code, show InviteCode component
        setIsVerified(false)
      }
    } catch (error) {
      console.error('Error checking verification status:', error)
      setIsVerified(false)
    }
  }

  const handleVerified = async () => {
    // Double-check verification status before redirecting
    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser()
      
      if (!currentUser) {
        setIsAuthenticated(false)
        return
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('subscription_status, trial_end_date, user_basic_info, onboarding_completed')
        .eq('id', currentUser.id)
        .single()

      const { data: inviteData } = await supabase
        .from('invite_code')
        .select('used_by')
        .contains('used_by', [currentUser.id])

      // Check if trial is still valid
      const today = new Date()
      const trialEndDate = profile?.trial_end_date ? new Date(profile.trial_end_date) : null
      const isTrialActive = profile?.subscription_status === 'trial' && trialEndDate && today < trialEndDate

      // Check if user needs to complete profile setup
      const needsProfileSetup = !profile?.user_basic_info || 
        !Object.values(profile?.user_basic_info || {}).some(value => value)

      const hasSubscription = 
        profile?.subscription_status === 'active' || 
        profile?.subscription_status === 'invite_code' ||
        isTrialActive

      const hasInviteCode = inviteData && inviteData.length > 0
      if (hasSubscription || hasInviteCode) {
        setIsVerified(true)
        
        // If onboarding is not completed, go to onboarding
        if (profile?.onboarding_completed === false) {
          router.push('/onboarding')
        }
        // If user needs to complete profile setup, redirect to theme selection first
        else if (needsProfileSetup) {
          // Reset onboarding status
          await supabase
            .from('profiles')
            .update({ onboarding_completed: false })
            .eq('id', currentUser.id)
            
          router.push('/onboarding/theme')
        } else {
          router.push('/dashboard')
        }
      } else {
        // User doesn't have an active subscription, just set isVerified to false
        setIsVerified(false)
      }
    } catch (error) {
      console.error('Error verifying status:', error)
    }
  }

  // Show loading state
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-violet-600 mb-4"></div>
        <h2 className="text-xl font-semibold text-gray-800">Loading...</h2>
      </div>
    )
  }

  // If not authenticated, show login
  if (!isAuthenticated) {
    return <Login onAuthSuccess={handleAuthSuccess} />
  }
  
  // If authenticated but not verified, show invite code verification
  if (isAuthenticated && !isVerified) {
    return <InviteCode onVerified={handleVerified} />
  }
  
  // If authenticated and verified, redirect to appropriate page
  if (isAuthenticated && isVerified && initialCheckDone) {
    // If we have a user and need to check onboarding
    if (user) {
      // Intentionally return without redirection to allow the useEffect to handle routing
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-violet-600 mb-4"></div>
          <h2 className="text-xl font-semibold text-gray-800">Preparing your experience...</h2>
        </div>
      )
    }
    
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-violet-600 mb-4"></div>
        <h2 className="text-xl font-semibold text-gray-800">Redirecting...</h2>
      </div>
    )
  }

  // This is a fallback that should never happen, but just in case, redirect to login
  router.push('/login')
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-violet-600 mb-4"></div>
      <h2 className="text-xl font-semibold text-gray-800">Redirecting to login...</h2>
    </div>
  )
} 