// Added SEO meta tags using metadata export for Next.js
export const metadata = {
    title: 'Course | LearnInDoo',
    description: 'Access your personalized dashboard and manage your profile on LearnInDoo.',
    openGraph: {
        title: 'Course | LearnInDoo',
        description: 'Access your personalized dashboard and manage your profile on LearnInDoo.',
        url: 'https://yourdomain.com', // Replace with your actual domain
    },
    twitter: {
        card: 'summary_large_image',
        site: '@your_twitter_handle', // Replace with your Twitter handle
        title: 'Course | LearnInDoo',
        description: 'Access your personalized dashboard and manage your profile on LearnInDoo.'
    }
};

import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import CourseClient from './CourseClient';
import { redirect } from 'next/navigation';

// Helper function for date formatting
const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
};

export default async function CoursePage(props) {
    const params = await props.params;
    const cookieStore = cookies();
    const supabase = createServerComponentClient({ cookies: () => cookieStore });
    const title = decodeURIComponent(params.title);

    // More secure authentication check
    const {
        data: { user },
        error: userError
    } = await supabase.auth.getUser();

    if (userError || !user) {
        console.error('Auth error:', userError);
        redirect('/');
    }

    try {
        // Fetch course data
        const { data: course, error: courseError } = await supabase
                .from("courses")
                .select("id")
                .eq("title", title)
                .single();

        if (courseError) throw courseError;

        // Fetch topics
        const { data: topics, error: topicsError } = await supabase
                .from("topics")
                .select("*")
            .eq("course_id", course.id)

        if (topicsError) throw topicsError;

        // Fetch exams and lessons for topics
        const topicIds = topics.map(topic => topic.id);
        
        const [
            { data: exams, error: examsError },
            { data: examTopics, error: examTopicsError },
            { data: assignments, error: assignmentsError },
            { data: lessons, error: lessonsError }
        ] = await Promise.all([
            supabase
                .from("exams")
                .select("*")
                .eq("uid", user.id),
            supabase
                .from("exam_topics")
                .select("*"),
            supabase
                .from("assignments")
                .select("*")
                .in("topic_id", topicIds),
            supabase
                .from("lessons")
                .select("*")
                .in("topic_id", topicIds)
        ]);

        if (examsError) throw examsError;
        if (examTopicsError) throw examTopicsError;
        if (assignmentsError) throw assignmentsError;
        if (lessonsError) throw lessonsError;

        // Filter exams that are associated with the course's topics
        const courseExams = exams.filter(exam => {
            const examTopicIds = examTopics
                .filter(et => et.exam_id === exam.id)
                .map(et => et.topic_id);
            return examTopicIds.some(topicId => topicIds.includes(topicId));
        });

        // Process assignments to get only upcoming ones
                const today = new Date();
                today.setHours(0, 0, 0, 0);
        const upcomingAssignments = assignments.filter(assignment => {
                    const assignmentDate = new Date(assignment.date);
                    assignmentDate.setHours(0, 0, 0, 0);
            return assignmentDate >= today;
        });

        // Format dates before sending to client
        const formattedExams = courseExams.map(exam => ({
            ...exam,
            date: formatDate(exam.date)
        }));

        const formattedAssignments = upcomingAssignments.map(assignment => ({
            ...assignment,
            date: formatDate(assignment.date)
        }));

        const initialData = {
            courseId: course.id,
            title,
            topics,
            exams: formattedExams,
            examTopics,
            assignments: formattedAssignments,
            examLessons: lessons.reduce((acc, lesson) => {
                if (lesson.exam_id) {
                    if (!acc[lesson.exam_id]) {
                        acc[lesson.exam_id] = [];
                    }
                    acc[lesson.exam_id].push(lesson);
                }
                return acc;
            }, {})
        };

        return <CourseClient initialData={initialData} />;

    } catch (error) {
        console.error('Error loading course:', error);
        redirect('/dashboard');
    }
}