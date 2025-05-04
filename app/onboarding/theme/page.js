import { viewport } from '../../config/viewport';
import { sharedMetadata } from '../../config/metadata';
import ThemeSelectionForm from '../../components/Onboarding/ThemeSelectionForm';
import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export { viewport };

export const metadata = {
  ...sharedMetadata,
  title: 'Choose Your Theme | LearnInDoo',
  description: 'Choose between dark and light theme for your LearnInDoo experience.',
  openGraph: {
    ...sharedMetadata.openGraph,
    title: 'Choose Your Theme | LearnInDoo',
    description: 'Choose between dark and light theme for your LearnInDoo experience.',
  },
  twitter: {
    ...sharedMetadata.twitter,
    title: 'Choose Your Theme | LearnInDoo',
    description: 'Choose between dark and light theme for your LearnInDoo experience.'
  }
};

export default async function ThemeSelectionPage() {
  const cookieStore = cookies();
  const supabase = createServerComponentClient({ cookies: () => cookieStore });

  // Check if user is authenticated
  const { data: { user }, error } = await supabase.auth.getUser();

  if (!user || error) {
    redirect('/login');
  }

  // Get user's profile to check onboarding status
  const { data: profile } = await supabase
    .from('profiles')
    .select('onboarding_completed')
    .eq('id', user.id)
    .single();

  // If user has already completed onboarding, redirect to dashboard
  if (profile?.onboarding_completed === true) {
    redirect('/dashboard');
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Choose Your Theme</h1>
          <p className="mt-2 text-lg text-gray-600">
            Select a theme that suits your style and comfort.
          </p>
        </div>

        <div className="bg-white shadow rounded-lg">
          <ThemeSelectionForm />
        </div>

        <p className="mt-4 text-sm text-gray-500 text-center">
          You can always change this later in your settings.
        </p>
      </div>
    </div>
  );
} 