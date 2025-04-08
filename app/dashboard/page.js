import { viewport } from '../config/viewport';
import { sharedMetadata } from '../config/metadata';
import InviteCodeWrapper from '../components/Login/InviteCodeWrapper';

export { viewport };

export const metadata = {
    ...sharedMetadata,
    title: 'Dashboard | LearnInDoo',
    description: 'Access your personalized dashboard and manage your profile on LearnInDoo.',
    openGraph: {
        ...sharedMetadata.openGraph,
        title: 'Dashboard | LearnInDoo',
        description: 'Access your personalized dashboard and manage your profile on LearnInDoo.',
    },
    twitter: {
        ...sharedMetadata.twitter,
        title: 'Dashboard | LearnInDoo',
        description: 'Access your personalized dashboard and manage your profile on LearnInDoo.'
    }
};

import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import DashboardClient from './DashboardClient';
import { loadDashboardData } from "../utils/loadDashboardData";
import LoadingCard from '../components/LoadingCard';
import { redirect } from 'next/navigation';

// Marking the component as async allows us to await the cookies API
export default async function DashboardPage() {
    const cookieStore = cookies();
    const supabase = createServerComponentClient({ cookies: () => cookieStore });

    // More secure authentication check
    const {
        data: { user },
        error: userError
    } = await supabase.auth.getUser();

    if (userError || !user) {
        console.error('Auth error:', userError);
        redirect('/');
    }

    // Check if user has a valid subscription or invite code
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

    // Verify user has either a subscription, invite code, or active trial
    const hasSubscription = 
        profile?.subscription_status === 'active' || 
        profile?.subscription_status === 'invite_code' ||
        isTrialActive;
    const hasInviteCode = inviteData && inviteData.length > 0;

    // If user is not verified, show the invite code component instead of redirecting
    if (!hasSubscription && !hasInviteCode) {
        return (
            <div className="min-h-screen">
                <InviteCodeWrapper />
            </div>
        );
    }

    const initialData = await loadDashboardData();
    const calendarData = await loadDashboardData();
    
    return (
        <div className="min-h-screen">
            <DashboardClient initialData={initialData} calendarData={calendarData} useFallback={<LoadingCard />} />
        </div>
    )
} 