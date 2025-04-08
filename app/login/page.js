import { viewport } from '../config/viewport';
import { sharedMetadata } from '../config/metadata';

export { viewport };

export const metadata = {
    ...sharedMetadata,
    title: 'Login | Learnindoo',
    description: 'Sign in to access your personalized dashboard and manage your profile on Learnindoo.',
    openGraph: {
        ...sharedMetadata.openGraph,
        title: 'Login | Learnindoo',
        description: 'Sign in to access your personalized dashboard and manage your profile on Learnindoo.',
    },
    twitter: {
        ...sharedMetadata.twitter,
        title: 'Login | Learnindoo',
        description: 'Sign in to access your personalized dashboard and manage your profile on Learnindoo.'
    }
};

// Import the AuthFlow component and necessary dependencies
import AuthFlow from '../components/Login/AuthFlow';
import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export default async function LoginPage() {
    const cookieStore = cookies();
    const supabase = createServerComponentClient({ cookies: () => cookieStore });
    
    // Check if user is already authenticated
    const { data: { user }, error } = await supabase.auth.getUser();
    
    if (!user || error) {
        return <AuthFlow />;
    }

    // If user is authenticated, check verification status
    const { data: profile } = await supabase
        .from('profiles')
        .select('subscription_status, trial_end_date')
        .eq('id', user.id)
        .single();

    const { data: inviteData } = await supabase
        .from('invite_code')
        .select('used_by')
        .contains('used_by', [user.id]);

    // Check if trial is still valid
    const today = new Date();
    const trialEndDate = profile?.trial_end_date ? new Date(profile.trial_end_date) : null;
    const isTrialActive = profile?.subscription_status === 'trial' && trialEndDate && today < trialEndDate;

    // If trial has expired, update user profile
    if (profile?.subscription_status === 'trial' && trialEndDate && today >= trialEndDate) {
        await supabase
            .from('profiles')
            .update({ subscription_status: 'none' })
            .eq('id', user.id);
    }

    const hasSubscription = 
        profile?.subscription_status === 'active' || 
        profile?.subscription_status === 'invite_code' ||
        isTrialActive;
    const hasInviteCode = inviteData && inviteData.length > 0;

    // Only redirect to dashboard if user is both authenticated and verified
    if (hasSubscription || hasInviteCode) {
        redirect('/dashboard');
    }

    // If authenticated but not verified, show the auth flow which will handle showing the invite code
    return <AuthFlow />;
} 