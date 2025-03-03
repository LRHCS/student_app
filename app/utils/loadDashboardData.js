// src/utils/loadDashboardData.js
import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
};

export async function loadDashboardData() {
    try {
        const supabase = createServerComponentClient({ cookies });
        
        // Get authenticated user data securely
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        
        if (userError || !user) {
            console.error('Auth error:', userError);
            redirect('/');
        }

        // Fetch courses
        const { data: courses, error: coursesError } = await supabase
            .from('courses')
            .select('*')
            .eq('uid', user.id);

        if (coursesError) {
            console.error('Error fetching courses:', coursesError);
        }

        // First get the groups where the user is a member
        const { data: membergroups, error: memberError } = await supabase
            .from('group_members')
            .select('group_id')
            .eq('uid', user.id);

        if (memberError) {
            console.error('Error fetching group memberships:', memberError);
        }

        // Get the actual groups data
        const { data: studygroups, error: groupsError } = await supabase
            .from('groups')
            .select('*')
            .in('id', membergroups?.map(m => m.group_id) || []);

        if (groupsError) {
            console.error('Error fetching groups:', groupsError);
        }

        // Fetch other data
        const [
            { data: topics },
            { data: exams },
            { data: assignments },
            { data: lessons },
            { data: examTopics }
        ] = await Promise.all([
            supabase
                .from('topics')
                .select('*'),
            supabase
                .from('exams')
                .select('*')
                .eq('uid', user.id),
            supabase
                .from('assignments')
                .select('*')
                .eq('uid', user.id),
            supabase
                .from('lessons')
                .select('*'),
            supabase
                .from('exam_topics')
                .select('*')
        ]);

        // Format dates in the data before passing to client
        const formattedStudygroups = studygroups?.map(group => ({
            ...group,
        })) || [];

        // Fetch pending invitations
        // Fetch pending group invitations for the user
        const { data: invitations, error: invitationsError } = await supabase
            .from('group_invitations')
            .select(`
                *,
                group:group_id (
                    id,
                    title,
                    description,
                    created_at
                ),
                inviter:invited_by (
                    display_name,
                    avatar
                )
            `)
            .eq('email', user.email)
            .is('accepted', false);  // Only get pending invitations
        if (invitationsError) throw invitationsError;

        return {
            courses: courses || [],
            topics: topics || [],
            exams: exams || [],
            examTopics: examTopics || [],
            user: user,
            assignments: assignments || [],
            lessons: lessons || [],
            studygroups: formattedStudygroups,
            pendingInvitations: invitations || []
        };
    } catch (error) {
        console.error('Dashboard error:', error);
        redirect('/');
    }
}
