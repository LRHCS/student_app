'use client';

import { useState, useEffect } from 'react';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { FaGraduationCap, FaGlobe, FaLanguage, FaBook } from 'react-icons/fa';
import { useRouter } from 'next/navigation';

export default function UserBasicInfoForm({ userId, initialData = {}, onComplete, isOnboarding = false }) {
  const supabase = createClientComponentClient();
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    grade: initialData.grade || '',
    major: initialData.major || '',
    country: initialData.country || '',
    language: initialData.language || '',
    educationProgram: initialData.educationProgram || '',
  });
  const router = useRouter();
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  
  // Determine if data is currently empty to decide initial edit state
  const isDataEmpty = Object.values(initialData).every(value => !value);
  // When onboarding, always show edit mode
  const [isEditing, setIsEditing] = useState(isOnboarding || isDataEmpty);

  useEffect(() => {
    // Update form data and editing state when initialData changes
    const newFormData = {
      grade: initialData.grade || '',
      major: initialData.major || '',
      country: initialData.country || '',
      language: initialData.language || '',
      educationProgram: initialData.educationProgram || '',
    };
    setFormData(newFormData);
    
    // If onboarding, always remain in edit mode
    if (!isOnboarding) {
      const currentlyEmpty = Object.values(newFormData).every(value => !value);
      setIsEditing(currentlyEmpty);
    }
  }, [initialData, isOnboarding]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);

    try {
      console.log('Saving profile data...');
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ user_basic_info: formData })
        .eq('id', userId);
      
      if (updateError) throw updateError;
      
      console.log('Profile data saved successfully');
      setSuccess(true);
      
      // If not in onboarding, exit edit mode
      if (!isOnboarding) {
        setIsEditing(false);
      }

      // If this is part of onboarding flow, use the provided onComplete callback
      if (isOnboarding && onComplete) {
        onComplete(formData);
      } 
      // Otherwise, handle regular profile update navigation
      else if (onComplete) {
        onComplete(formData);
      } else {
        // Fallback if no onComplete provided
        router.push("/dashboard");
      }
    } catch (err) {
      console.error('Error saving profile:', err);
      setError(err.message);
      // Keep the form open in edit mode if save fails
      setIsSaving(false);
    }
  };

  // For onboarding flow, always show edit mode
  if (isOnboarding || isEditing) {
    return (
      <div className="bg-white p-4 rounded-lg shadow">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Basic Information</h3>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="grade" className="block text-sm font-medium text-gray-700">
              Grade
            </label>
            <select
              id="grade"
              name="grade"
              value={formData.grade}
              onChange={handleChange}
              className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
            >
              <option value="">Select Grade</option>
              <option value="9th Grade">9th Grade</option>
              <option value="10th Grade">10th Grade</option>
              <option value="11th Grade">11th Grade</option>
              <option value="12th Grade">12th Grade</option>
              <option value="Freshman">University Freshman</option>
              <option value="Sophomore">University Sophomore</option>
              <option value="Junior">University Junior</option>
              <option value="Senior">University Senior</option>
              <option value="Graduate">Graduate Student</option>
              <option value="Other">Other</option>
            </select>
          </div>
          
          <div>
            <label htmlFor="major" className="block text-sm font-medium text-gray-700">
              Major
            </label>
            <input
              type="text"
              id="major"
              name="major"
              value={formData.major}
              onChange={handleChange}
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
              placeholder="Your major or field of study"
            />
          </div>
          
          <div>
            <label htmlFor="country" className="block text-sm font-medium text-gray-700">
              Country
            </label>
            <input
              type="text"
              id="country"
              name="country"
              value={formData.country}
              onChange={handleChange}
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
              placeholder="Your country"
            />
          </div>
          
          <div>
            <label htmlFor="language" className="block text-sm font-medium text-gray-700">
              Language
            </label>
            <input
              type="text"
              id="language"
              name="language"
              value={formData.language}
              onChange={handleChange}
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
              placeholder="Primary language"
            />
          </div>
          
          <div>
            <label htmlFor="educationProgram" className="block text-sm font-medium text-gray-700">
              Specific Education Program
            </label>
            <select
              id="educationProgram"
              name="educationProgram"
              value={formData.educationProgram}
              onChange={handleChange}
              className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
            >
              <option value="">Select Program</option>
              <optgroup label="Switzerland">
                <option value="Matura">Matura (Gymnasiale Maturität)</option>
                <option value="Fachmatura">Fachmatura (Specialized Baccalaureate)</option>
                <option value="Berufsmatura">Berufsmatura (Vocational Baccalaureate)</option>
                <option value="Regular">Regular Curriculum</option>
              </optgroup>
              <optgroup label="USA/International">
                <option value="AP">Advanced Placement (AP)</option>
                <option value="IB">International Baccalaureate (IB)</option>
                <option value="A-Levels">A-Levels</option>
                <option value="Cambridge">Cambridge</option>
                <option value="Other">Other</option>
              </optgroup>
            </select>
          </div>
          
          {error && (
            <div className="text-sm text-red-600">{error}</div>
          )}
          
          <div className="flex justify-end space-x-3">
            {!isDataEmpty && !isOnboarding && (
              <button
                type="button"
                onClick={() => {
                  // Reset form to initial data and exit edit mode
                  setFormData({
                    grade: initialData.grade || '',
                    major: initialData.major || '',
                    country: initialData.country || '',
                    language: initialData.language || '',
                    educationProgram: initialData.educationProgram || '',
                  });
                  setError(null);
                  setIsEditing(false);
                }}
                disabled={isSaving}
                className="inline-flex justify-center py-2 px-4 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex justify-center py-2 px-4 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-violet-600 hover:bg-violet-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-violet-500"
            >
              {isSaving ? 'Saving...' : isOnboarding ? 'Continue' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // Display mode (when not onboarding and not editing)
  return (
    <div className="bg-white p-4 rounded-lg shadow">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-medium text-gray-900">Basic Information</h3>
        <button
          onClick={() => setIsEditing(true)}
          className="px-3 py-1 text-sm bg-blue-50 text-blue-600 rounded hover:bg-blue-100"
        >
          Edit
        </button>
      </div>
      
      <div className="space-y-3">
        {formData.grade && (
          <div className="flex items-center">
            <FaGraduationCap className="text-gray-500 mr-2" />
            <div>
              <span className="text-gray-600 text-sm">Grade:</span>
              <p className="font-medium">{formData.grade}</p>
            </div>
          </div>
        )}
        
        {formData.major && (
          <div className="flex items-center">
            <FaBook className="text-gray-500 mr-2" />
            <div>
              <span className="text-gray-600 text-sm">Major:</span>
              <p className="font-medium">{formData.major}</p>
            </div>
          </div>
        )}
        
        {formData.country && (
          <div className="flex items-center">
            <FaGlobe className="text-gray-500 mr-2" />
            <div>
              <span className="text-gray-600 text-sm">Country:</span>
              <p className="font-medium">{formData.country}</p>
            </div>
          </div>
        )}
        
        {formData.language && (
          <div className="flex items-center">
            <FaLanguage className="text-gray-500 mr-2" />
            <div>
              <span className="text-gray-600 text-sm">Language:</span>
              <p className="font-medium">{formData.language}</p>
            </div>
          </div>
        )}
        
        {formData.educationProgram && (
          <div className="flex items-center">
            <FaGraduationCap className="text-gray-500 mr-2" />
            <div>
              <span className="text-gray-600 text-sm">Education Program:</span>
              <p className="font-medium">{formData.educationProgram}</p>
            </div>
          </div>
        )}
      </div>
      
      {success && (
        <div className="mt-3 text-sm text-green-600">Information updated successfully!</div>
      )}
    </div>
  );
} 