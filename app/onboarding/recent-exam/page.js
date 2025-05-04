import { viewport } from '../../config/viewport';
import { sharedMetadata } from '../../config/metadata';
import RecentExamForm from '../../components/Onboarding/RecentExamForm';
import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export { viewport };

export const metadata = {
  ...sharedMetadata,
  title: 'Add Exam Information | LearnInDoo',
  description: 'Enter your exam details to help personalize your learning experience.',
  openGraph: {
    ...sharedMetadata.openGraph,
    title: 'Add Exam Information | LearnInDoo',
    description: 'Enter your exam details to help personalize your learning experience.',
  },
  twitter: {
    ...sharedMetadata.twitter,
    title: 'Add Exam Information | LearnInDoo',
    description: 'Enter your exam details to help personalize your learning experience.'
  }
};

export default async function RecentExamPage() {
  const cookieStore = cookies();
  const supabase = createServerComponentClient({ cookies: () => cookieStore });

  // Check if user is authenticated
  const { data: { user }, error } = await supabase.auth.getUser();

  if (!user || error) {
    redirect('/login');
  }

  // Get user's courses directly from the courses table
  const { data: courses } = await supabase
    .from('courses')
    .select('id, title')
    .eq('uid', user.id)
    .order('updated_at', { ascending: false });

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Add Exam Details</h1>
          <p className="mt-2 text-lg text-gray-600">
            Enter your exam information to help us personalize your learning experience.
          </p>
        </div>

        <div className="bg-white shadow rounded-lg">
          <RecentExamForm 
            userId={user.id}
            userCourses={courses || []}
          />
        </div>

        <p className="mt-4 text-sm text-gray-500 text-center">
          This information will help us tailor content to your specific needs.
        </p>
      </div>
    </div>
  );
} 