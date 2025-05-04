'use client';

import { useState, useEffect } from 'react';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { FaCalendarAlt, FaGraduationCap, FaTags, FaEdit, FaTrash, FaPlus } from 'react-icons/fa';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';

export default function ExamsClient({ userId, userCourses = [], userExams = [] }) {
  const router = useRouter();
  const supabase = createClientComponentClient();
  const [isAddingExam, setIsAddingExam] = useState(false);
  const [exams, setExams] = useState(userExams);
  const [editingExam, setEditingExam] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const [examToDelete, setExamToDelete] = useState(null);
  
  // Form state
  const [formData, setFormData] = useState({
    title: '',
    date: '',
    courseId: '',
    topics: []
  });
  const [currentTopic, setCurrentTopic] = useState('');

  // Reset form when changing between add and edit modes
  useEffect(() => {
    if (editingExam) {
      // Find the exam topics
      const examTopics = editingExam.topic_exams?.map(te => 
        te.topics?.title || ''
      ).filter(Boolean) || [];
      
      setFormData({
        title: editingExam.title || '',
        date: editingExam.date || '',
        courseId: '', // We'd need to fetch the course ID from a topic
        topics: examTopics
      });
    } else if (!isAddingExam) {
      // Reset form when closing
      setFormData({
        title: '',
        date: '',
        courseId: '',
        topics: []
      });
      setCurrentTopic('');
    }
  }, [editingExam, isAddingExam]);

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

  const resetForm = () => {
    setFormData({
      title: '',
      date: '',
      courseId: '',
      topics: []
    });
    setCurrentTopic('');
    setEditingExam(null);
    setIsAddingExam(false);
    setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setSuccessMessage(null);
    
    try {
      const url = '/api/exams';
      const method = editingExam ? 'PUT' : 'POST';
      const body = editingExam 
        ? { ...formData, examId: editingExam.id }
        : formData;
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      
      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.error || `Failed to ${editingExam ? 'update' : 'create'} exam`);
      }
      
      // Refresh data
      const { data: updatedExams, error: examsError } = await supabase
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
        .eq('uid', userId)
        .order('date', { ascending: true });
        
      if (examsError) throw examsError;
      
      setExams(updatedExams || []);
      setSuccessMessage(editingExam ? 'Exam updated successfully!' : 'Exam added successfully!');
      resetForm();
      
      // Refresh router to update any cached data
      router.refresh();
    } catch (error) {
      console.error('Error saving exam data:', error);
      setError(error.message || 'An error occurred while saving the exam.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (exam) => {
    setEditingExam(exam);
    setIsAddingExam(true);
  };

  const handleDelete = (exam) => {
    setExamToDelete(exam);
    setShowConfirmDelete(true);
  };

  const confirmDelete = async () => {
    if (!examToDelete) return;
    
    setIsSubmitting(true);
    setError(null);
    
    try {
      const response = await fetch(`/api/exams?id=${examToDelete.id}`, {
        method: 'DELETE'
      });
      
      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.error || 'Failed to delete exam');
      }
      
      // Remove from local state
      setExams(exams.filter(exam => exam.id !== examToDelete.id));
      setSuccessMessage('Exam deleted successfully!');
      
      // Refresh router to update any cached data
      router.refresh();
    } catch (error) {
      console.error('Error deleting exam:', error);
      setError(error.message || 'An error occurred while deleting the exam.');
    } finally {
      setIsSubmitting(false);
      setShowConfirmDelete(false);
      setExamToDelete(null);
    }
  };

  const getTopicsForExam = (exam) => {
    const topicNames = exam.topic_exams?.map(te => 
      te.topics?.title || ''
    ).filter(Boolean);
    
    return topicNames.length ? topicNames.join(', ') : 'No topics';
  };

  const formatExamDate = (dateString) => {
    try {
      return format(new Date(dateString), 'MMM dd, yyyy');
    } catch (e) {
      return dateString || 'No date';
    }
  };

  return (
    <div className="p-6">
      {successMessage && (
        <div className="mb-4 p-3 bg-green-50 text-green-700 rounded-md">
          {successMessage}
        </div>
      )}
      
      {error && (
        <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-md">
          {error}
        </div>
      )}
      
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">Your Exams</h2>
        <button
          onClick={() => setIsAddingExam(true)}
          className="flex items-center gap-2 px-3 py-2 bg-violet-600 text-white rounded-md hover:bg-violet-700 transition-colors"
        >
          <FaPlus className="text-sm" /> Add Exam
        </button>
      </div>
      
      {/* Exams List */}
      <div className="overflow-hidden rounded-lg border border-gray-200">
        {exams.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Title
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Topics
                  </th>
                  <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {exams.map((exam) => (
                  <tr key={exam.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{exam.title}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-500">
                        <FaCalendarAlt className="inline mr-2 text-gray-400" />
                        {formatExamDate(exam.date)}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-500 max-w-xs truncate">
                        <FaTags className="inline mr-2 text-gray-400" />
                        {getTopicsForExam(exam)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <button
                        onClick={() => handleEdit(exam)}
                        className="text-indigo-600 hover:text-indigo-900 mr-4"
                      >
                        <FaEdit className="inline mr-1" /> Edit
                      </button>
                      <button
                        onClick={() => handleDelete(exam)}
                        className="text-red-600 hover:text-red-900"
                      >
                        <FaTrash className="inline mr-1" /> Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 px-4 text-center text-gray-500">
            No exams found. Click "Add Exam" to create your first exam.
          </div>
        )}
      </div>
      
      {/* Add/Edit Exam Modal */}
      {isAddingExam && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50 backdrop-blur-sm">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg m-4 overflow-y-auto max-h-[90vh]">
            <div className="p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                {editingExam ? 'Edit Exam' : 'Add New Exam'}
              </h3>
              
              <form onSubmit={handleSubmit}>
                <div className="space-y-6">
                  <div>
                    <label htmlFor="title" className="block text-sm font-medium text-gray-700">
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
                    <label htmlFor="date" className="block text-sm font-medium text-gray-700">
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
                  </div>
                  
                  {userCourses.length > 0 && (
                    <div>
                      <label htmlFor="courseId" className="block text-sm font-medium text-gray-700">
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
                    </div>
                  )}
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Topics
                    </label>
                    <div className="flex mt-1">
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
                
                <div className="mt-6 flex justify-end space-x-3">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-violet-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-violet-600 hover:bg-violet-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-violet-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? 'Saving...' : editingExam ? 'Update Exam' : 'Add Exam'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
      
      {/* Delete Confirmation Modal */}
      {showConfirmDelete && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50 backdrop-blur-sm">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md m-4 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Confirm Deletion</h3>
            <p className="text-gray-500 mb-4">
              Are you sure you want to delete the exam "{examToDelete?.title}"? This action cannot be undone.
            </p>
            
            <div className="mt-6 flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => {
                  setShowConfirmDelete(false);
                  setExamToDelete(null);
                }}
                className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500"
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="inline-flex justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Deleting...' : 'Delete Exam'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
} 