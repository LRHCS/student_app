import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import ExamClient from './ExamClient';
import { Suspense } from 'react';
import LoadingCard from '../../components/LoadingCard';

// Add this helper function at the top
const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
};

export default async function ExamPage({ params }) {
    const { id } = params;
    
    // Wait for cookies to be available
    const cookieStore = cookies();
    const supabase = createServerComponentClient({ cookies: () => cookieStore });

    // Check authentication
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
        redirect('/');
    }

    try {
        // Fetch exam details
        const { data: examData, error: examError } = await supabase
            .from("exams")
            .select("id, title, date, shared_list, status")
            .eq("id", id)
            .or(`uid.eq.${session.user.id},shared_list.cs.{${session.user.id}}`)
            .single();

        if (examError) throw examError;

        // Fetch topics that have this exam in their exam_list
        const { data: topicsData, error: topicsError } = await supabase
            .from("topics")
            .select("id, title, course_id")
            .filter('exam_list', 'cs', `[{"id": "${examData.id}"}]`);

        if (topicsError) throw topicsError;

        // Fetch all unique courses for these topics
        const courseIds = [...new Set(topicsData.map(t => t.course_id))];
        const { data: coursesData, error: coursesError } = await supabase
            .from("courses")
            .select("id, title")
            .in("id", courseIds);

        if (coursesError) throw coursesError;

        // Fetch lessons for all related topics
        const { data: lessonsData, error: lessonsError } = await supabase
            .from("lessons")
            .select("id, title, content, status, topic_id, shared_list")
            .in("topic_id", topicsData.map(t => t.id))
            .or(`uid.eq.${session.user.id},shared_list.cs.{${session.user.id}},exam_id.eq.${id}`);

        if (lessonsError) throw lessonsError;

        const user_id = session.user.id;
        const initialData = {
            exam: {
                ...examData,
                topics: topicsData.map(topic => ({
                    ...topic,
                    course: coursesData.find(c => c.id === topic.course_id)
                })),
                user_id: user_id
            },
            lessons: lessonsData || []
        };

        return (
            <Suspense fallback={<LoadingCard />}>
                <ExamClient initialData={initialData} />
            </Suspense>
        );

    } catch (error) {
        console.error('Error loading exam:', error);
        redirect('/dashboard');
    }
}
