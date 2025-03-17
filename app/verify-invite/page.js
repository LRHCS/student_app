import { viewport } from '../config/viewport';
import { sharedMetadata } from '../config/metadata';

export { viewport };

export const metadata = {
    ...sharedMetadata,
    title: 'Verify Invitation | Learnindoo',
    description: 'Enter your invitation code to access Learnindoo.',
    openGraph: {
        ...sharedMetadata.openGraph,
        title: 'Verify Invitation | Learnindoo',
        description: 'Enter your invitation code to access Learnindoo.',
    },
    twitter: {
        ...sharedMetadata.twitter,
        title: 'Verify Invitation | Learnindoo',
        description: 'Enter your invitation code to access Learnindoo.'
    }
};

// Import the InviteCode component
import InviteVerificationPage from './InviteVerificationPage'; 
import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export default async function VerifyInvitePage() {
    const supabase = createServerComponentClient({ cookies });
    
    // Check session on server
    const { data: { session } } = await supabase.auth.getSession();
    
    // If not authenticated, redirect to login
    if (!session) {
        redirect('/login');
    }
    
    // Check if already invite verified (server-side check)
    const cookieStore = cookies();
    const inviteVerified = cookieStore.get('inviteVerified')?.value === 'true';
    
    // If already verified, redirect to dashboard
    if (inviteVerified) {
        redirect('/dashboard');
    }

    return <InviteVerificationPage />;
} 