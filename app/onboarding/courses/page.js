import { viewport } from '../../config/viewport';
import { sharedMetadata } from '../../config/metadata';
import CourseSelectionForm from '../../components/Onboarding/CourseSelectionForm';
import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export { viewport };

export const metadata = {
  ...sharedMetadata,
  title: 'Select Your Courses | LearnInDoo',
  description: 'Choose the courses you are currently taking or interested in.',
  openGraph: {
    ...sharedMetadata.openGraph,
    title: 'Select Your Courses | LearnInDoo',
    description: 'Choose the courses you are currently taking or interested in.',
  },
  twitter: {
    ...sharedMetadata.twitter,
    title: 'Select Your Courses | LearnInDoo',
    description: 'Choose the courses you are currently taking or interested in.'
  }
};

export default async function CourseSelectionPage() {
  const cookieStore = cookies();
  const supabase = createServerComponentClient({ cookies: () => cookieStore });

  // Check if user is authenticated
  const { data: { user }, error } = await supabase.auth.getUser();

  if (!user || error) {
    redirect('/login');
  }

  // Get available courses - first get user's own courses
  const { data: userCourses } = await supabase
    .from('courses')
    .select('id, title, order')
    .eq('uid', user.id)
    .order('order');
    
  // Also get any public/shared courses that might be available
  const { data: publicCourses } = await supabase
    .from('courses')
    .select('id, title, order')
    .neq('uid', user.id)
    .is('is_public', true)
    .order('title');
    
  // Combine user's personal courses and public courses, if any exist
  const courses = [
    ...(userCourses || []),
    ...(publicCourses || [])
  ];

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Select Your Courses</h1>
          <p className="mt-2 text-lg text-gray-600">
            Choose the courses you are currently taking or interested in.
          </p>
        </div>

        <div className="bg-white shadow rounded-lg">
          <CourseSelectionForm 
            userId={user.id}
            availableCourses={courses || []}
          />
        </div>

        <p className="mt-4 text-sm text-gray-500 text-center">
          You can add or remove courses later from your dashboard.
        </p>
      </div>
    </div>
  );
} 