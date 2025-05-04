'use client';

import { useState } from 'react';
import { useOnboarding, ONBOARDING_STEPS } from '../../contexts/OnboardingContext';
import { FaBook, FaCalendarAlt, FaGraduationCap, FaTags, FaFileAlt, FaArrowRight } from 'react-icons/fa';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function RecentExamForm({ userId, userCourses = [] }) {
  const router = useRouter();
  const { updateOnboardingData, nextStep } = useOnboarding();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    date: '',
    courseId: '',
    topics: []
  });
  const [currentTopic, setCurrentTopic] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleAddTopic = () => {
    if (currentTopic.trim()) {
      setFormData(prev => ({
        ...prev,
        topics: [...prev.topics, currentTopic.trim()]
      }));
      setCurrentTopic('');
    }
  };

  const handleRemoveTopic = (index) => {
    setFormData(prev => ({
      ...prev,
      topics: prev.topics.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    
    try {
      // Save exam data to onboarding data
      await updateOnboardingData(ONBOARDING_STEPS.RECENT_EXAM, formData);
      
      // Create exam using the API
      const response = await fetch('/api/exams', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });
      
      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.error || 'Failed to create exam');
      }
      
      // Refresh router to update any cached data
      router.refresh();
      
      // Show success state instead of automatically moving to next step
      setIsSuccess(true);
      
      // Reset form data
      setFormData({
        title: '',
        date: '',
        courseId: '',
        topics: []
      });
      setCurrentTopic('');
      
    } catch (error) {
      console.error('Error saving exam data:', error);
      setError(error.message || 'An error occurred while saving the exam.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="p-6">
        <div className="text-center">
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-green-100">
            <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h3 className="mt-3 text-lg font-medium text-gray-900">Exam Added Successfully!</h3>
          <p className="mt-2 text-sm text-gray-500">
            Your exam has been saved. You can now add more exams or continue with setup.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row justify-center gap-3">
            <button
              onClick={() => setIsSuccess(false)}
              className="inline-flex justify-center items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-violet-600 hover:bg-violet-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-violet-500"
            >
              Add Another Exam
            </button>
            <Link
              href="/exams"
              className="inline-flex justify-center items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-violet-500"
            >
              Manage All Exams <FaArrowRight className="ml-2" />
            </Link>
            <button
              onClick={nextStep}
              className="inline-flex justify-center items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-violet-500"
            >
              Continue Setup
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="p-6">
      <div className="mb-6">
        <h3 className="text-lg font-medium text-gray-900">Exam Details</h3>
        <p className="mt-1 text-sm text-gray-600">
          Enter information about your exam to help us personalize your study content.
        </p>
      </div>
      
      {error && (
        <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-md">
          {error}
        </div>
      )}
      
      <div className="space-y-6">
        <div>
          <label htmlFor="title" className="block text-sm font-medium text-gray-700 flex items-center">
            <FaFileAlt className="mr-2 text-gray-400" />
            Exam Title
          </label>
          <input
            type="text"
            id="title"
            name="title"
            value={formData.title}
            onChange={handleChange}
            placeholder="E.g., Midterm Exam, Final Exam, Quiz 3"
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-violet-500 focus:border-violet-500 sm:text-sm"
            required
          />
        </div>
        
        <div>
          <label htmlFor="date" className="block text-sm font-medium text-gray-700 flex items-center">
            <FaCalendarAlt className="mr-2 text-gray-400" />
            Exam Date
          </label>
          <input
            type="date"
            id="date"
            name="date"
            value={formData.date}
            onChange={handleChange}
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-violet-500 focus:border-violet-500 sm:text-sm"
            required
          />
          <p className="mt-1 text-xs text-gray-500">Select the date of your exam</p>
        </div>
        
        {userCourses.length > 0 && (
          <div>
            <label htmlFor="courseId" className="block text-sm font-medium text-gray-700 flex items-center">
              <FaGraduationCap className="mr-2 text-gray-400" />
              Course
            </label>
            <select
              id="courseId"
              name="courseId"
              value={formData.courseId}
              onChange={handleChange}
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 pl-3 pr-10 focus:outline-none focus:ring-violet-500 focus:border-violet-500 sm:text-sm"
            >
              <option value="">Select a course</option>
              {userCourses.map(course => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-500">Connect this exam to one of your courses</p>
          </div>
        )}
        
        <div>
          <label className="block text-sm font-medium text-gray-700 flex items-center">
            <FaTags className="mr-2 text-gray-400" />
            Topics
          </label>
          <p className="mt-1 text-xs text-gray-500 mb-2">
            Add specific topics for this exam
          </p>
          <div className="flex">
            <input
              type="text"
              value={currentTopic}
              onChange={(e) => setCurrentTopic(e.target.value)}
              placeholder="Add a topic"
              className="block w-full border border-gray-300 rounded-l-md shadow-sm py-2 px-3 focus:outline-none focus:ring-violet-500 focus:border-violet-500 sm:text-sm"
              onKeyPress={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTopic();
                }
              }}
            />
            <button
              type="button"
              onClick={handleAddTopic}
              className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-r-md text-white bg-violet-600 hover:bg-violet-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-violet-500"
            >
              Add
            </button>
          </div>
          
          {formData.topics.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {formData.topics.map((topic, index) => (
                <span
                  key={index}
                  className="inline-flex items-center py-1 px-2 rounded-full text-xs font-medium bg-violet-100 text-violet-800"
                >
                  {topic}
                  <button
                    type="button"
                    className="ml-1 inline-flex text-violet-500 hover:text-violet-700 focus:outline-none"
                    onClick={() => handleRemoveTopic(index)}
                  >
                    <span className="sr-only">Remove topic</span>
                    &times;
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
      
      <div className="flex items-center justify-between border-t mt-8 pt-4">
        <div className="text-sm">
          <p className="text-gray-600">
            This will help us suggest relevant study materials.
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={() => nextStep()}
            className="inline-flex items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-violet-500"
          >
            Skip for now
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white bg-violet-600 hover:bg-violet-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-violet-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'Saving...' : 'Save Exam'}
          </button>
        </div>
      </div>
    </form>
  );
} 