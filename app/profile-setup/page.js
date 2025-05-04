import { viewport } from '../config/viewport';
import { sharedMetadata } from '../config/metadata';
import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import ProfileSetupForm from '../components/Profile/ProfileSetupForm';

export { viewport };

export const metadata = {
    ...sharedMetadata,
    title: 'Profile Setup | LearnInDoo',
    description: 'Complete your profile setup to get started with LearnInDoo.',
    openGraph: {
        ...sharedMetadata.openGraph,
        title: 'Profile Setup | LearnInDoo',
        description: 'Complete your profile setup to get started with LearnInDoo.',
    },
    twitter: {
        ...sharedMetadata.twitter,
        title: 'Profile Setup | LearnInDoo',
        description: 'Complete your profile setup to get started with LearnInDoo.'
    }
};

export default async function ProfileSetupPage() {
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
        .select('user_basic_info, onboarding_data')
        .eq('id', user.id)
        .single();

    // If user already has basic info, redirect to dashboard
    if (profile?.user_basic_info && Object.values(profile.user_basic_info).some(value => value)) {
        redirect('/dashboard');
    }

    // Check if user has selected a theme first - if not, redirect to theme selection
    if (!profile?.onboarding_data?.theme) {
        redirect('/onboarding/theme');
    }

    return (
        <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto">
                <div className="text-center mb-8">
                    <h1 className="text-3xl font-bold text-gray-900">Welcome to LearnInDoo!</h1>
                    <p className="mt-2 text-lg text-gray-600">
                        Let's get to know you better. Please fill out your basic information to continue.
                    </p>
                </div>

                <div className="bg-white shadow rounded-lg">
                    <ProfileSetupForm 
                        userId={user.id} 
                        initialData={profile?.user_basic_info || {}}
                    />
                </div>

                <p className="mt-4 text-sm text-gray-500 text-center">
                    This information helps us personalize your learning experience.
                </p>
            </div>
        </div>
    );
} 