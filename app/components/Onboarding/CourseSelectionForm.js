'use client';

import { useState } from 'react';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { useOnboarding, ONBOARDING_STEPS } from '../../contexts/OnboardingContext';
import { FaBook, FaPlus, FaCheck, FaTimes, FaTrash } from 'react-icons/fa';
import { v4 as uuidv4 } from 'uuid';

export default function CourseSelectionForm({ userId, availableCourses = [] }) {
  const supabase = createClientComponentClient();
  const { onboardingData, updateOnboardingData, nextStep } = useOnboarding();
  const [selectedCourses, setSelectedCourses] = useState(onboardingData.courses || []);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  // For adding custom courses
  const [isAddingCourse, setIsAddingCourse] = useState(false);
  const [newCourse, setNewCourse] = useState({ title: '' });
  const [addingError, setAddingError] = useState('');

  const handleToggleCourse = (course) => {
    setSelectedCourses(prev => {
      // Check if course is already selected
      const isSelected = prev.some(c => c.id === course.id);
      
      if (isSelected) {
        // Remove course if already selected
        return prev.filter(c => c.id !== course.id);
      } else {
        // Add course if not already selected
        return [...prev, course];
      }
    });
  };

  const handleAddNewCourse = async () => {
    // Validate new course
    if (!newCourse.title.trim()) {
      setAddingError('Course title is required');
      return;
    }
    
    setAddingError('');
    
    try {
      // Insert new course into courses table matching the schema
      const { data: courseData, error: courseError } = await supabase
        .from('courses')
        .insert({
          id: uuidv4(), // Generate UUID for the course
          title: newCourse.title.trim(),
          uid: userId,
          order: 999 // Give it a high order number so it appears at the end of the list
        })
        .select('id, title')
        .single();
      
      if (courseError) throw courseError;
      
      // Add new course to selected courses
      setSelectedCourses(prev => [...prev, courseData]);
      
      // Reset form
      setNewCourse({ title: '' });
      setIsAddingCourse(false);
    } catch (error) {
      console.error('Error adding new course:', error);
      setAddingError('Failed to add course. Please try again.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      // Save selected courses to onboarding data
      await updateOnboardingData(ONBOARDING_STEPS.COURSES, selectedCourses);
      
      // Move to next step
      nextStep();
    } catch (error) {
      console.error('Error saving course selections:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filter courses based on search query
  const filteredCourses = searchQuery
    ? availableCourses.filter(course => 
        course.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !selectedCourses.some(sc => sc.id === course.id)
      )
    : availableCourses.filter(course => !selectedCourses.some(sc => sc.id === course.id));

  return (
    <form onSubmit={handleSubmit} className="p-6">
      {/* Selected Courses Section */}
      <div className="mb-6">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-lg font-medium text-gray-900">Your Selected Courses</h3>
            <p className="text-sm text-gray-500">
              {selectedCourses.length === 0 
                ? "No courses selected yet. Select from available courses below or add your own." 
                : `${selectedCourses.length} course${selectedCourses.length !== 1 ? 's' : ''} selected`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsAddingCourse(true)}
            className="inline-flex items-center px-3 py-1.5 border border-violet-500 text-sm font-medium rounded-md text-violet-700 bg-violet-50 hover:bg-violet-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-violet-500"
          >
            <FaPlus className="mr-1.5 h-3 w-3" /> Add Course
          </button>
        </div>

        {selectedCourses.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            {selectedCourses.map(course => (
              <div 
                key={course.id}
                className="p-4 border-2 rounded-lg border-violet-500 bg-violet-50 flex justify-between items-center"
              >
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="w-6 h-6 bg-violet-600 rounded-full flex items-center justify-center">
                      <FaCheck className="text-white text-xs" />
                    </div>
                  </div>
                  <div className="ml-3">
                    <h4 className="text-base font-medium text-gray-900">{course.title}</h4>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleCourse(course)}
                  className="text-gray-400 hover:text-red-500"
                  aria-label="Remove course"
                >
                  <FaTrash className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      
      {/* Add New Course Form */}
      {isAddingCourse && (
        <div className="bg-gray-50 p-4 rounded-lg mb-6 border border-gray-200">
          <div className="flex justify-between items-center mb-3">
            <h4 className="font-medium text-gray-800">Add New Course</h4>
            <button 
              type="button" 
              onClick={() => {
                setIsAddingCourse(false);
                setNewCourse({ title: '' });
                setAddingError('');
              }}
              className="text-gray-400 hover:text-gray-600"
            >
              <FaTimes />
            </button>
          </div>
          
          {addingError && (
            <div className="text-red-500 text-sm mb-3">{addingError}</div>
          )}
          
          <div className="space-y-3">
            <div>
              <label htmlFor="courseTitle" className="block text-sm font-medium text-gray-700">
                Course Title *
              </label>
              <input
                type="text"
                id="courseTitle"
                value={newCourse.title}
                onChange={(e) => setNewCourse({...newCourse, title: e.target.value})}
                placeholder="E.g., Advanced Mathematics 101"
                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-violet-500 focus:border-violet-500 sm:text-sm"
                required
              />
            </div>
            
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleAddNewCourse}
                className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-violet-600 hover:bg-violet-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-violet-500"
              >
                Add Course
              </button>
            </div>
          </div>
        </div>
      )}
      
     
      
      <div className="flex items-center justify-between pt-4 border-t border-gray-200">
        <div>
          {selectedCourses.length > 0 && (
            <p className="text-sm text-green-600 font-medium">
              <FaCheck className="inline mr-1" /> 
              Ready to continue
            </p>
          )}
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
            {isSubmitting ? 'Saving...' : 'Continue'}
          </button>
        </div>
      </div>
    </form>
  );
} 