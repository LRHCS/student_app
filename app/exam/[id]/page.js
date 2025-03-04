import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import ExamClient from './ExamClient';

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
    const { id } = await params;
    
    // Wait for cookies to be available
    const cookieStore = await cookies();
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
            .select("id, title, date, shared_list")
            .eq("id", id)
            .or(`uid.eq.${session.user.id},shared_list.cs.{${session.user.id}}`)
            .single();

        if (examError) throw examError;

        // Fetch exam topics
        const { data: examTopicsData, error: examTopicsError } = await supabase
            .from("exam_topics")
            .select("topic_id")
            .eq("exam_id", examData.id);

        if (examTopicsError) throw examTopicsError;

        // Fetch all related topics
        const topicIds = examTopicsData.map(et => et.topic_id);
        const { data: topicsData, error: topicsError } = await supabase
            .from("topics")
            .select("id, title, course_id")
            .in("id", topicIds);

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
            .in("topic_id", topicIds)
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

        return <ExamClient initialData={initialData} />;

    } catch (error) {
        console.error('Error loading exam:', error);
        redirect('/dashboard');
    }
}
