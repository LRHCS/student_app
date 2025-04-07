'use client';

import { useRouter } from 'next/navigation';
import UserBasicInfoForm from './UserBasicInfoForm';

export default function ProfileSetupForm({ userId, initialData }) {
  const router = useRouter();

  const handleComplete = async () => {
    try {
      console.log('Profile setup complete, redirecting to dashboard...');
      
      // Use window.location for a full page reload and navigation
      window.location.href = '/dashboard';
    } catch (error) {
      console.error('Navigation error:', error);
    }
  };

  return (
    <UserBasicInfoForm 
      userId={userId} 
      initialData={initialData}
      onComplete={handleComplete}
    />
  );
} 