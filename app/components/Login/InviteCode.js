'use client'

import { useState, useEffect } from 'react'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { FaLock, FaArrowRight, FaCheckCircle, FaGift } from 'react-icons/fa'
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

// Utility function to store invite code temporarily
function storeInviteCode(code) {
  try {
    sessionStorage.setItem('temp_invite_code', code)
    return true
  } catch (error) {
    console.error('Error storing invite code:', error)
    return false
  }
}

// Add utility function to calculate trial end date
function getTrialEndDate() {
  const endDate = new Date();
  endDate.setDate(endDate.getDate() + 7);
  return endDate.toISOString();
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

export default function InviteCode({ onVerified }) {
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [showPayment, setShowPayment] = useState(true)
  const [selectedPlan, setSelectedPlan] = useState(null)
  const [clientSecret, setClientSecret] = useState(null)
  const [activatingTrial, setActivatingTrial] = useState(false)
  const supabase = createClientComponentClient()
  const router = useRouter()

  // Reset state when switching tabs
  useEffect(() => {
    setLoading(false)
    setError(null)
    
    if (showPayment) {
      setCode('')
    } else {
      setSelectedPlan(null)
      setClientSecret(null)
    }
  }, [showPayment])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!code.trim()) {
      setError('Please enter an invite code')
      return
    }

    setLoading(true)
    setError(null)

    try {
      // Get current user first
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        throw new Error('No authenticated user found')
      }

      console.log('Checking invite code for user:', user.id)

      // Query the invite_code table to check if the code exists and matches
      const { data, error } = await supabase
        .from('invite_code')
        .select('code, id, used_by, user_count')
        .eq('code', code.trim())
        .single()

      if (error) {
        console.error('Error querying invite code:', error)
        setError('Invalid invite code. Please try again.')
        return
      }
      
      if (!data) {
        console.error('No invite code found')
        setError('Invalid invite code. Please try again.')
        return
      }

      console.log('Found invite code:', data)

      // Initialize usedBy array properly
      const usedBy = Array.isArray(data.used_by) ? data.used_by : []
      
      // Update the invite code usage if user hasn't used it before
      if (!usedBy.includes(user.id)) {
        console.log('Adding user to used_by list')
        const updatedUsedBy = [...usedBy, user.id]
        const updatedUserCount = (data.user_count || 0) + 1
        
        const { error: updateError } = await supabase
          .from('invite_code')
          .update({
            used_by: updatedUsedBy,
            user_count: updatedUserCount,
            last_used_at: new Date().toISOString()
          })
          .eq('id', data.id)

        if (updateError) {
          console.error('Error updating invite code:', updateError)
          throw updateError
        }
      } else {
        console.log('User already in used_by list')
      }

      // Update the user's profile to mark them as verified via subscription status
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          subscription_status: 'invite_code',
          // Reset onboarding flags
          onboarding_completed: false,
          onboarding_data: null
        })
        .eq('id', user.id)

      if (profileError) {
        console.error('Error updating profile:', profileError)
        throw profileError
      }

      // Store verification in localStorage
      localStorage.setItem('iv_token', btoa(`${user.id}_${Date.now()}`))
      localStorage.setItem('iv_timestamp', Date.now().toString())
      
      console.log('Verification successful, calling onVerified callback')
      
      // Call onVerified callback
      if (onVerified) {
        onVerified()
      }
    } catch (error) {
      console.error('Error verifying invite code:', error)
      setError('Error verifying code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleStartTrial = async () => {
    setActivatingTrial(true)
    setError(null)

    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        throw new Error('No authenticated user found')
      }

      // Calculate trial end date (7 days from now)
      const trialEndDate = getTrialEndDate()

      // Update the user's profile to mark them as in trial
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          subscription_status: 'trial',
          trial_end_date: trialEndDate,
          // Reset onboarding flags
          onboarding_completed: false,
          onboarding_data: null
        })
        .eq('id', user.id)

      if (profileError) {
        throw profileError
      }

      // Store verification in localStorage
      localStorage.setItem('iv_token', btoa(`${user.id}_${Date.now()}`))
      localStorage.setItem('iv_timestamp', Date.now().toString())
      
      if (onVerified) {
        onVerified()
      }
    } catch (error) {
      console.error('Error activating trial:', error)
      setError('Error activating trial. Please try again.')
    } finally {
      setActivatingTrial(false)
    }
  }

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
      // Get current user
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        throw new Error('No authenticated user found')
      }

      // Update user's subscription status
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          subscription_status: 'active',
          // Reset onboarding_completed to false to trigger the onboarding flow
          onboarding_completed: false
        })
        .eq('id', user.id)

      if (updateError) {
        throw updateError
      }

      onVerified()
    } catch (error) {
      console.error('Error handling successful payment:', error)
      setError('Payment successful but failed to complete setup. Please contact support.')
    }
  }

  const handlePaymentError = (errorMessage) => {
    setError(errorMessage)
    setClientSecret(null)
  }

  const appearance = {
    theme: 'stripe',
    variables: {
      colorPrimary: '#7c3aed',
    },
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-white py-12 px-4">
      <div className="max-w-4xl w-full space-y-8">
        <div>
          <h2 className="mt-6 text-center text-3xl font-bold">
            {showPayment ? 'Choose Your Plan' : 'Enter Invite Code'}
          </h2>
          <div className="mt-4 flex justify-center">
            <div className="flex border rounded-lg p-1">
              <button
                type="button" 
                onClick={(e) => {
                  e.preventDefault()
                  setShowPayment(false)
                  setSelectedPlan(null)
                  setClientSecret(null)
                  setError(null)
                }}
                className={`px-4 py-2 rounded-md text-sm font-medium ${
                  !showPayment ? 'bg-violet-600 text-white' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                Invite Code
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault()
                  setShowPayment(true)
                  setError(null)
                }}
                className={`px-4 py-2 rounded-md text-sm font-medium ${
                  showPayment ? 'bg-violet-600 text-white' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                Payment Plans
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="border border-violet-600 bg-gray-100 px-4 py-3 rounded relative" role="alert">
            <span className="block sm:inline">{error}</span>
          </div>
        )}

        {!showPayment ? (
          <form onSubmit={handleSubmit} className="mt-8 space-y-6">
            <div>
              <div className="flex items-center border-2 p-2 rounded-md">
                <FaLock className="text-gray-500 mr-2" />
                <input
                  id="invite-code"
                  name="invite-code"
                  type="text"
                  required
                  className="block w-full px-3 py-2 border-0 text-black placeholder-gray-500 focus:outline-none focus:ring-0 sm:text-sm bg-transparent"
                  placeholder="Enter your invite code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center py-3 px-4 border border-violet-600 rounded-md text-sm font-medium text-white bg-violet-600 hover:bg-violet-700 focus:outline-none disabled:opacity-50"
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
                    Continue
                    <FaArrowRight className="ml-2" />
                  </span>
                )}
              </button>
            </div>
          </form>
        ) : (
          <>
            {!clientSecret ? (
              <div className="mt-8 space-y-8">
                {/* Free Trial Card */}
                <div className="border-2 border-violet-600 p-8 rounded-lg relative ">
                  <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                    <span className="bg-violet-600 text-white px-4 py-1 rounded-full text-sm font-bold">
                      TRY FREE
                    </span>
                  </div>
                  <div className="text-center">
                    <h3 className="text-2xl font-bold">7-Day Free Trial</h3>
                    <div className="mt-4">
                      <span className="text-4xl font-bold text-violet-600">$0</span>
                    </div>
                    <p className="text-sm text-gray-500 mt-2">
                      Full access for 7 days, no credit card required
                    </p>
                  </div>
                  <ul className="mt-6 space-y-4">
                    <li className="flex items-center">
                      <FaCheckCircle className="text-violet-600 mr-3" />
                      <span>Full access to all features</span>
                    </li>
                    <li className="flex items-center">
                      <FaCheckCircle className="text-violet-600 mr-3" />
                      <span>Unlimited AI-powered tools</span>
                    </li>
                    <li className="flex items-center">
                      <FaCheckCircle className="text-violet-600 mr-3" />
                      <span>No credit card required</span>
                    </li>
                    <li className="flex items-center">
                      <FaCheckCircle className="text-violet-600 mr-3" />
                      <span>Cancel anytime</span>
                    </li>
                  </ul>
                  <button
                    type="button"
                    onClick={handleStartTrial}
                    disabled={activatingTrial}
                    className="mt-8 w-full py-3 px-4 border border-violet-600 rounded-md font-medium text-white bg-violet-600 hover:bg-violet-700 focus:outline-none disabled:opacity-50"
                  >
                    {activatingTrial ? (
                      <span className="flex items-center justify-center">
                        <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Activating...
                      </span>
                    ) : (
                      <span className="flex items-center justify-center">
                        Start Free Trial
                        <FaGift className="ml-2" />
                      </span>
                    )}
                  </button>
                </div>

                <div className="text-center text-xl font-semibold text-gray-700">
                  Or choose a subscription plan
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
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
          </>
        )}
        
        {showPayment && !clientSecret && (
          <div className="text-center mt-8 text-sm text-gray-500">
            All plans include a 14-day money-back guarantee. No questions asked.
          </div>
        )}
      </div>
    </div>
  )
} 