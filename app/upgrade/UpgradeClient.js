'use client'

import { useState, useEffect } from 'react'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { FaCheckCircle, FaArrowLeft, FaInfoCircle } from 'react-icons/fa'
import { loadStripe } from '@stripe/stripe-js'
import {  
  Elements,
  PaymentElement,
  useStripe,
  useElements
} from '@stripe/react-stripe-js'
import { useRouter } from 'next/navigation'

// Initialize Stripe
const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)

// Make sure we have a valid publishable key
if (!process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY) {
  console.error('Missing Stripe publishable key')
}

const plans = [
  {
    name: 'Monthly Plan',
    price: '10',
    period: 'month',
    features: [
      'Full access to all features',
      'Unlimited AI-powered tools',
      'Priority support',
      'Cancel anytime'
    ]
  },
  {
    name: 'Yearly Plan',
    price: '100',
    period: 'year',
    originalPrice: '120',
    savings: 'Save 17%',
    features: [
      'Everything in monthly plan',
      '2 months free',
      'Exclusive yearly member benefits',
      'Lock in current price'
    ],
    popular: true
  }
]

// Payment Form Component
const PaymentForm = ({ clientSecret, plan, onSuccess, onError }) => {
  const stripe = useStripe()
  const elements = useElements()
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!stripe || !elements) return

    setLoading(true)
    setErrorMessage('')

    try {
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        redirect: 'if_required'
      })

      if (error) {
        setErrorMessage(error.message)
        onError(error.message)
      } else if (paymentIntent.status === 'succeeded') {
        onSuccess()
      }
    } catch (err) {
      setErrorMessage('An unexpected error occurred.')
      onError('An unexpected error occurred.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4">
      <PaymentElement />
      {errorMessage && (
        <div className="text-red-500 mt-2 text-sm">{errorMessage}</div>
      )}
      <button
        type="submit"
        disabled={!stripe || loading}
        className="mt-4 w-full py-3 px-4 border border-violet-600 rounded-md font-medium text-white bg-violet-600 hover:bg-violet-700 focus:outline-none disabled:opacity-50"
      >
        {loading ? (
          <span className="flex items-center justify-center">
            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            Processing...
          </span>
        ) : (
          'Pay Now'
        )}
      </button>
    </form>
  )
}

export default function UpgradeClient({ userId }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [selectedPlan, setSelectedPlan] = useState(null)
  const [clientSecret, setClientSecret] = useState(null)
  const [paymentSuccess, setPaymentSuccess] = useState(false)
  const [isTrialExpired, setIsTrialExpired] = useState(false)
  const [isInitialLoading, setIsInitialLoading] = useState(true)
  const supabase = createClientComponentClient()
  const router = useRouter()

  // Check if user's trial has expired
  useEffect(() => {
    const checkTrialStatus = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('subscription_status, trial_end_date')
            .eq('id', user.id)
            .single()
          
          // Determine if trial is expired
          if (profile?.subscription_status === 'none' && profile?.trial_end_date) {
            const trialEndDate = new Date(profile.trial_end_date)
            const now = new Date()
            
            if (trialEndDate <= now) {
              setIsTrialExpired(true)
            }
          }
        }
      } catch (error) {
        console.error('Error checking trial status:', error)
      } finally {
        setIsInitialLoading(false)
      }
    }
    
    checkTrialStatus()
  }, [supabase])

  const handlePayment = async (plan) => {
    setSelectedPlan(plan)
    setLoading(true)
    setError(null)

    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        throw new Error('No authenticated user found')
      }

      const response = await fetch('/api/create-payment-intent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: parseFloat(plan.price),
          plan: plan.name,
          userId: user.id
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to create payment intent')
      }

      const data = await response.json()
      setClientSecret(data.clientSecret)
    } catch (error) {
      console.error('Payment error:', error)
      setError('Failed to initialize payment. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handlePaymentSuccess = async () => {
    try {
      setPaymentSuccess(true)
      
      // Update user's subscription status
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          subscription_status: 'active',
          // Set trial end date to null since user has paid subscription
          trial_end_date: null
        })
        .eq('id', userId)
      
      if (updateError) {
        console.error('Error updating subscription status:', updateError)
      }
      
      // Check if user needs profile setup
      const { data: profile } = await supabase
        .from('profiles')
        .select('user_basic_info, onboarding_completed')
        .eq('id', userId)
        .single()
      
      // Determine if user has completed profile setup
      const hasProfileInfo = profile?.user_basic_info && 
        Object.values(profile.user_basic_info).some(value => value)
      
      // If user hasn't completed onboarding or profile setup, redirect to theme selection page
      if (!profile?.onboarding_completed || !hasProfileInfo) {
        // Ensure onboarding flag is set to false for new users
        await supabase
          .from('profiles')
          .update({ onboarding_completed: false })
          .eq('id', userId)
          
        setTimeout(() => {
          router.push('/onboarding/theme')
        }, 3000) // Show success message for 3 seconds before redirecting
      } else {
        // Otherwise redirect to dashboard after 3 seconds
        setTimeout(() => {
          router.push('/dashboard')
        }, 3000)
      }
    } catch (error) {
      console.error('Error in payment success handler:', error)
    }
  }

  const handlePaymentError = (errorMessage) => {
    setError(errorMessage)
    setClientSecret(null)
  }

  const handleBackToDashboard = () => {
    // First, ensure the user's subscription status is restored to trial
    // if it was temporarily set to none
    const restoreSubscriptionStatus = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('subscription_status, trial_end_date')
            .eq('id', user.id)
            .single()
          
          // Only update if the user has a trial end date that's in the future
          // but subscription is currently set to none
          if (profile?.trial_end_date && profile.subscription_status === 'none') {
            const trialEndDate = new Date(profile.trial_end_date)
            const now = new Date()
            
            if (trialEndDate > now) {
              await supabase
                .from('profiles')
                .update({ 
                  subscription_status: 'trial',
                })
                .eq('id', user.id)
            }
          }
        }
        // Navigate directly to dashboard
        router.push('/dashboard')
      } catch (error) {
        console.error('Error restoring subscription status:', error)
        // Still try to navigate even if there's an error
        router.push('/dashboard')
      }
    }
    
    restoreSubscriptionStatus()
  }

  const appearance = {
    theme: 'stripe',
    variables: {
      colorPrimary: '#7c3aed',
    },
  }

  if (paymentSuccess) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white py-12 px-4">
        <div className="max-w-md w-full space-y-8 text-center">
          <div className="bg-violet-100 rounded-full w-20 h-20 flex items-center justify-center mx-auto">
            <FaCheckCircle className="text-violet-600 text-4xl" />
          </div>
          <h2 className="text-3xl font-bold text-gray-800">Payment Successful!</h2>
          <p className="text-gray-600">
            Thank you for your subscription. We'll guide you through a quick setup to customize your experience.
          </p>
          <div className="pt-4">
            <button
              onClick={() => router.push('/onboarding')}
              className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-violet-600 hover:bg-violet-700"
            >
              Continue to Setup
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (isInitialLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white py-12 px-4">
        <div className="text-center">
          <svg className="animate-spin h-10 w-10 text-violet-600 mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <p className="mt-3 text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-white py-12 px-4">
      <div className="max-w-4xl w-full space-y-8">
        <div className="flex justify-between items-center">
          {!isTrialExpired && (
            <button 
              onClick={handleBackToDashboard}
              className="text-violet-600 hover:text-violet-800 flex items-center"
            >
              <FaArrowLeft className="mr-2" />
              Back to Dashboard
            </button>
          )}
          {isTrialExpired ? (
            <div className="text-left flex-1">
              <h2 className="text-3xl font-bold text-center">Choose Your Plan</h2>
            </div>
          ) : (
            <>
              <h2 className="text-3xl font-bold text-center">Choose Your Plan</h2>
              <div className="w-24"></div> {/* Empty div for centering */}
            </>
          )}
        </div>

        {isTrialExpired && (
          <div className="bg-violet-50 border-l-4 border-violet-600 p-4 mb-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <FaInfoCircle className="h-5 w-5 text-violet-600" />
              </div>
              <div className="ml-3">
                <p className="text-sm text-violet-800">
                  Your free trial has ended. Please choose a subscription plan to continue using all features.
                </p>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="border border-violet-600 bg-gray-100 px-4 py-3 rounded relative" role="alert">
            <span className="block sm:inline">{error}</span>
          </div>
        )}

        {!clientSecret ? (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-8">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`border-2 ${
                  plan.popular ? 'border-violet-600' : 'border-gray-200'
                } p-8 rounded-lg relative`}
              >
                {plan.popular && (
                  <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                    <span className="bg-violet-600 text-white px-4 py-1 rounded-full text-sm font-bold">
                      Save $20
                    </span>
                  </div>
                )}
                <div className="text-center">
                  <h3 className="text-2xl font-bold">{plan.name}</h3>
                  <div className="mt-4">
                    <span className="text-4xl font-bold">${plan.price}</span>
                    <span className="text-gray-500 ml-2">/{plan.period}</span>
                  </div>
                  {plan.originalPrice && (
                    <p className="text-sm text-gray-500 mt-2">
                      <span className="line-through">${plan.originalPrice}</span> - {plan.savings}
                    </p>
                  )}
                </div>
                <ul className="mt-6 space-y-4">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-center">
                      <FaCheckCircle className="text-violet-600 mr-3" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => handlePayment(plan)}
                  disabled={loading}
                  className="mt-8 w-full py-3 px-4 border border-violet-600 rounded-md font-medium text-white bg-violet-600 hover:bg-violet-700 focus:outline-none disabled:opacity-50"
                >
                  {loading && selectedPlan?.name === plan.name ? (
                    <span className="flex items-center justify-center">
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Processing...
                    </span>
                  ) : (
                    'Select Plan'
                  )}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-8 max-w-md mx-auto">
            <Elements stripe={stripePromise} options={{ clientSecret, appearance }}>
              <PaymentForm
                clientSecret={clientSecret}
                plan={selectedPlan}
                onSuccess={handlePaymentSuccess}
                onError={handlePaymentError}
              />
            </Elements>
          </div>
        )}
        
        <div className="text-center mt-8 text-sm text-gray-500">
          All plans include a 14-day money-back guarantee. No questions asked.
        </div>
      </div>
    </div>
  )
} 