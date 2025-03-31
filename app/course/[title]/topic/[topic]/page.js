import { viewport } from '../../../../config/viewport';
import { sharedMetadata } from '../../../../config/metadata';

export { viewport };

export const metadata = {
    ...sharedMetadata,
    title: 'Topic | LearnInDoo',
    description: 'Access your personalized dashboard and manage your profile on LearnInDoo.',
    openGraph: {
        ...sharedMetadata.openGraph,
        title: 'Topic | LearnInDoo',
        description: 'Sign in to access your personalized dashboard and manage your profile on LearnInDoo.',
    },
    twitter: {
        ...sharedMetadata.twitter,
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
        // First get the course ID
        const { data: course, error: courseError } = await supabase
            .from('courses')
            .select('id')
            .eq('title', courseTitle)
            .single();

        if (courseError) throw courseError;

        // Then fetch topic data with course ID and user ID
        const { data: topic, error: topicError } = await supabase
            .from('topics')
            .select('*, courses!inner(id, title)')
            .eq('title', topicTitle)
            .eq('course_id', course.id)
            .eq('uid', session.user.id)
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

        // Fetch topic with its exams through topic_exams
        const { data: topicExams, error: topicExamsError } = await supabase
            .from('topic_exams')
            .select(`
                exam:exam_id (
                    id,
                    title,
                    date,
                    updated_at
                )
            `)
            .eq('topic_id', topic.id);

        if (topicExamsError) {
            console.error('Error fetching topic exams:', topicExamsError);
            throw topicExamsError;
        }

        // Transform the data to match the expected format
        const exams = topicExams.map(te => ({
            id: te.exam.id,
            title: te.exam.title,
            date: te.exam.date,
            created_at: te.exam.updated_at
        }));

        // Format dates for assignments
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
            topicTitle,
            relatedExams: exams
        };

        return <TopicClient initialData={initialData} />;

    } catch (error) {
        console.error('Error loading topic:', error);
        redirect(`/course/${courseTitle}`);
    }
}
