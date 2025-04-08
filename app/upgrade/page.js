import { viewport } from '../config/viewport';
import { sharedMetadata } from '../config/metadata';
import UpgradeClient from './UpgradeClient';
import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export { viewport };

export const metadata = {
    ...sharedMetadata,
    title: 'Upgrade Your Plan | LearnInDoo',
    description: 'Choose a subscription plan to continue enjoying all features on LearnInDoo.',
    openGraph: {
        ...sharedMetadata.openGraph,
        title: 'Upgrade Your Plan | LearnInDoo',
        description: 'Choose a subscription plan to continue enjoying all features on LearnInDoo.',
    },
    twitter: {
        ...sharedMetadata.twitter,
        title: 'Upgrade Your Plan | LearnInDoo',
        description: 'Choose a subscription plan to continue enjoying all features on LearnInDoo.'
    }
};

export default async function UpgradePage() {
    const cookieStore = cookies();
    const supabase = createServerComponentClient({ cookies: () => cookieStore });

    // Check if user is authenticated
    const { data: { user }, error } = await supabase.auth.getUser();
    
    if (!user || error) {
        redirect('/login');
    }

    return (
        <div className="min-h-screen">
            <UpgradeClient userId={user.id} />
        </div>
    );
} 