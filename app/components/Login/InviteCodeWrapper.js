'use client'

import { useRouter } from 'next/navigation'
import InviteCode from './InviteCode'

export default function InviteCodeWrapper() {
  const router = useRouter()

  const handleVerified = () => {
    console.log('Invite code verified, redirecting to onboarding flow')
    router.refresh()
    
    // Add a small delay before redirecting to ensure state updates properly
    setTimeout(() => {
      router.push('/onboarding')
    }, 500)
  }

  return <InviteCode onVerified={handleVerified} />
} 