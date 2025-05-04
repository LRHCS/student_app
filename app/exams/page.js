import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import ExamsClient from './ExamsClient';

export const metadata = {
  title: 'Manage Exams | LearnInDoo',
  description: 'Create and manage your exam information to help personalize your learning experience.',
};

export default async function ExamsPage() {
  const cookieStore = cookies();
  const supabase = createServerComponentClient({ cookies: () => cookieStore });

  // Check if user is authenticated
  const { data: { user }, error } = await supabase.auth.getUser();

  if (!user || error) {
    redirect('/login');
  }

  // Get user's courses
  const { data: courses } = await supabase
    .from('courses')
    .select('id, title')
    .eq('uid', user.id)
    .order('updated_at', { ascending: false });

  // Get user's exams with topic information
  const { data: exams } = await supabase
    .from('exams')
    .select(`
      id, 
      title, 
      date, 
      status,
      topic_exams(
        topic_id,
        topics(id, title)
      )
    `)
    .eq('uid', user.id)
    .order('date', { ascending: true });

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Manage Your Exams</h1>
          <p className="mt-2 text-lg text-gray-600">
            Create and organize your upcoming exams to personalize your study plan.
          </p>
        </div>

        <div className="bg-white shadow rounded-lg">
          <ExamsClient 
            userId={user.id}
            userCourses={courses || []}
            userExams={exams || []}
          />
        </div>
      </div>
    </div>
  );
} 