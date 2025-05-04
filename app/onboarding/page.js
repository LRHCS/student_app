import { viewport } from '../config/viewport';
import { sharedMetadata } from '../config/metadata';
import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import OnboardingStart from '../components/Onboarding/OnboardingStart';

export { viewport };

export const metadata = {
  ...sharedMetadata,
  title: 'Welcome to LearnInDoo | Get Started',
  description: 'Complete your onboarding to get started with LearnInDoo.',
  openGraph: {
    ...sharedMetadata.openGraph,
    title: 'Welcome to LearnInDoo | Get Started',
    description: 'Complete your onboarding to get started with LearnInDoo.',
  },
  twitter: {
    ...sharedMetadata.twitter,
    title: 'Welcome to LearnInDoo | Get Started',
    description: 'Complete your onboarding to get started with LearnInDoo.'
  }
};

export default async function OnboardingPage() {
  const cookieStore = cookies();
  const supabase = createServerComponentClient({ cookies: () => cookieStore });

  // Check if user is authenticated
  const { data: { user }, error } = await supabase.auth.getUser();

  if (!user || error) {
    redirect('/login');
  }

  // Get user's profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('onboarding_completed, onboarding_data')
    .eq('id', user.id)
    .single();

  console.log('Onboarding page - User profile:', {
    userId: user.id,
    onboardingCompleted: profile?.onboarding_completed,
    hasOnboardingData: !!profile?.onboarding_data
  });

  // If user has already completed onboarding, redirect to dashboard
  if (profile?.onboarding_completed === true) {
    console.log('User has completed onboarding, redirecting to dashboard');
    redirect('/dashboard');
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Welcome to LearnInDoo!</h1>
          <p className="mt-2 text-lg text-gray-600">
            Let's set up your account to provide you with the best learning experience.
          </p>
        </div>

        <div className="bg-white shadow rounded-lg">
          <OnboardingStart userId={user.id} />
        </div>

        <p className="mt-4 text-sm text-gray-500 text-center">
          This onboarding will help us customize your learning experience.
        </p>
      </div>
    </div>
  );
} 