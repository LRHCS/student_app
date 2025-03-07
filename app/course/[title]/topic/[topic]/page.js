// Added SEO meta tags using metadata export for Next.js
export const metadata = {
    title: 'Topic | LearnInDoo',
    description: 'Access your personalized dashboard and manage your profile on LearnInDoo.',
    openGraph: {
        title: 'Topic | LearnInDoo',
        description: 'Sign in to access your personalized dashboard and manage your profile on LearnInDoo.',
        url: 'https://yourdomain.com', // Replace with your actual domain
    },
    twitter: {
        card: 'summary_large_image',
        site: '@your_twitter_handle', // Replace with your Twitter handle
        title: 'Topic | LearnInDoo',
        description: 'Access your personalized dashboard and manage your profile on LearnInDoo.'
    }
};

import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import TopicClient from './TopicClient';

export default async function TopicPage({ params }) {

    
    const {topic} = await params;
    const {title} = await params;

    const topicTitle = decodeURIComponent(topic);
    const courseTitle = decodeURIComponent(title);

    // Wait for cookies to be available
    const cookieStore = await cookies();
    const supabase = createServerComponentClient({ cookies: () => cookieStore });

    // Check authentication
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
        redirect('/');
    }

    try {
        // Fetch topic data
        const { data: topic, error: topicError } = await supabase
            .from('topics')
            .select('*')
            .eq('title', topicTitle)
            .single();

        if (topicError) throw topicError;

        // Fetch lessons for this topic
        const { data: lessons, error: lessonsError } = await supabase
            .from('lessons')
            .select('*')
            .eq('topic_id', topic.id)
            .order('id', { ascending: true });

        if (lessonsError) throw lessonsError;

        // Fetch assignments for this topic
        const { data: assignments, error: assignmentsError } = await supabase
            .from('assignments')
            .select('*')
            .eq('topic_id', topic.id);

        if (assignmentsError) throw assignmentsError;

        // Format dates for assignments, adding raw dueDate and formattedDate fields
        const formattedAssignments = assignments.map(assignment => ({
            ...assignment,
            formattedDate: assignment.date ? new Date(assignment.date).toLocaleDateString() : '',
            dueDate: assignment.date || null,
        }));

        const initialData = {
            topic,
            lessons,
            assignments: formattedAssignments,
            courseTitle,
            topicTitle
        };

        return <TopicClient initialData={initialData} />;

    } catch (error) {
        console.error('Error loading topic:', error);
        redirect(`/course/${courseTitle}`);
    }
}
