'use client';

import { useState, useEffect } from 'react';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { FaTrash, FaPlus, FaSearch } from 'react-icons/fa';

export default function TestAssistant() {
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [topics, setTopics] = useState([]);
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  
  const supabase = createClientComponentClient();
  
  // Setup realtime subscriptions for topics
  useEffect(() => {
    // Only set up if a course is selected
    if (!selectedCourse?.id) return;
    
    const topicsSubscription = supabase
      .channel('topics-test-changes')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'topics',
        filter: `course_id=eq.${selectedCourse.id}`
      }, (payload) => {
        const { eventType, new: newRecord, old: oldRecord } = payload;
        
        console.log(`Realtime event received for topics:`, eventType, payload);
        
        if (eventType === 'INSERT') {
          setTopics(prev => [...prev, newRecord]);
          setMessage(`Topic "${newRecord.title}" was added via realtime!`);
        } else if (eventType === 'UPDATE') {
          setTopics(prev => prev.map(topic => 
            topic.id === newRecord.id ? newRecord : topic
          ));
          setMessage(`Topic "${newRecord.title}" was updated via realtime!`);
        } else if (eventType === 'DELETE') {
          setTopics(prev => prev.filter(topic => topic.id !== oldRecord.id));
          setMessage(`Topic "${oldRecord.title}" was deleted via realtime!`);
        }
      })
      .subscribe();
      
    // Clean up subscription
    return () => {
      supabase.removeChannel(topicsSubscription);
    };
  }, [selectedCourse?.id, supabase]);
  
  useEffect(() => {
    fetchCourses();
  }, []);
  
  useEffect(() => {
    if (selectedCourse) {
      fetchTopics(selectedCourse.id);
    }
  }, [selectedCourse]);
  
  async function fetchCourses() {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('courses')
        .select('*')
        .order('title');
        
      if (error) throw error;
      setCourses(data || []);
      
      if (data && data.length > 0) {
        setSelectedCourse(data[0]);
      }
    } catch (error) {
      console.error('Error fetching courses:', error);
      setMessage(`Error fetching courses: ${error.message}`);
    } finally {
      setLoading(false);
    }
  }
  
  async function fetchTopics(courseId) {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('topics')
        .select('*')
        .eq('course_id', courseId)
        .order('title');
        
      if (error) throw error;
      setTopics(data || []);
    } catch (error) {
      console.error('Error fetching topics:', error);
      setMessage(`Error fetching topics: ${error.message}`);
    } finally {
      setLoading(false);
    }
  }
  
  async function createTopic() {
    if (!newTopicTitle.trim() || !selectedCourse) return;
    
    setLoading(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      
      if (!userId) {
        setMessage('You must be logged in to create topics');
        return;
      }
      
      const { data, error } = await supabase
        .from('topics')
        .insert({
          title: newTopicTitle,
          course_id: selectedCourse.id,
          uid: userId
        })
        .select()
        .single();
        
      if (error) throw error;
      
      setTopics([...topics, data]);
      setNewTopicTitle('');
      setMessage(`Topic "${data.title}" created successfully!`);
    } catch (error) {
      console.error('Error creating topic:', error);
      setMessage(`Error creating topic: ${error.message}`);
    } finally {
      setLoading(false);
    }
  }
  
  async function deleteTopic(id, title) {
    if (!confirm(`Are you sure you want to delete the topic "${title}"?`)) return;
    
    setLoading(true);
    try {
      const { error } = await supabase
        .from('topics')
        .delete()
        .eq('id', id);
        
      if (error) throw error;
      
      setTopics(topics.filter(topic => topic.id !== id));
      setMessage(`Topic "${title}" deleted successfully!`);
      
      // Also try to delete using the assistant API to verify it works
      try {
        const response = await fetch('/api/ai-assistant', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            userInput: `Delete the topic ${title} from ${selectedCourse.title}`,
            intentAnalysis: {
              intent: 'delete_topic',
              params: {
                topicTitle: title,
                courseTitle: selectedCourse.title
              },
              confidence: 0.95
            }
          }),
        });
        
        const result = await response.json();
        console.log('Assistant API response:', result);
      } catch (apiError) {
        console.error('Assistant API error:', apiError);
      }
      
    } catch (error) {
      console.error('Error deleting topic:', error);
      setMessage(`Error deleting topic: ${error.message}`);
    } finally {
      setLoading(false);
    }
  }
  
  async function testAssistantDelete(title) {
    setLoading(true);
    try {
      // Try to delete using the assistant API
      const response = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userInput: `Delete the topic ${title} from ${selectedCourse.title}`,
          intentAnalysis: {
            intent: 'delete_topic',
            params: {
              topicTitle: title,
              courseTitle: selectedCourse.title
            },
            confidence: 0.95
          }
        }),
      });
      
      const result = await response.json();
      console.log('Assistant API response:', result);
      setMessage(`Assistant API response: ${result.message}`);
      
      // Refresh topics
      fetchTopics(selectedCourse.id);
    } catch (error) {
      console.error('Assistant API error:', error);
      setMessage(`Assistant API error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  }
  
  async function createBasketballTopic() {
    if (!selectedCourse) return;
    
    setLoading(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      
      if (!userId) {
        setMessage('You must be logged in to create topics');
        return;
      }
      
      const { data, error } = await supabase
        .from('topics')
        .insert({
          title: 'Basketball',
          course_id: selectedCourse.id,
          uid: userId
        })
        .select()
        .single();
        
      if (error) throw error;
      
      setTopics([...topics, data]);
      setMessage(`Topic "Basketball" created successfully!`);
    } catch (error) {
      console.error('Error creating Basketball topic:', error);
      setMessage(`Error creating Basketball topic: ${error.message}`);
    } finally {
      setLoading(false);
    }
  }
  
  return (
    <div className="container mx-auto p-6 max-w-5xl">
      <h1 className="text-3xl font-bold mb-6 text-blue-600">AI Assistant Testing Page</h1>
      
      {message && (
        <div className="mb-4 p-3 bg-blue-100 text-blue-800 rounded-md">
          {message}
        </div>
      )}
      
      <div className="mb-6">
        <h2 className="text-xl font-semibold mb-2">Courses</h2>
        <div className="flex flex-wrap gap-2">
          {courses.map(course => (
            <button
              key={course.id}
              onClick={() => setSelectedCourse(course)}
              className={`px-4 py-2 rounded-md ${
                selectedCourse?.id === course.id 
                  ? 'bg-blue-600 text-white' 
                  : 'bg-gray-200 hover:bg-gray-300'
              }`}
            >
              {course.title}
            </button>
          ))}
        </div>
      </div>
      
      {selectedCourse && (
        <div className="mb-6">
          <h2 className="text-xl font-semibold mb-2">Topics in {selectedCourse.title}</h2>
          
          <div className="flex mb-4">
            <input
              type="text"
              value={newTopicTitle}
              onChange={(e) => setNewTopicTitle(e.target.value)}
              placeholder="New topic title"
              className="flex-1 p-2 border rounded-l-md focus:outline-none focus:ring-2 focus:ring-blue-300"
            />
            <button
              onClick={createTopic}
              disabled={loading || !newTopicTitle.trim()}
              className="bg-green-600 text-white px-4 py-2 rounded-r-md hover:bg-green-700 disabled:bg-gray-400"
            >
              <FaPlus />
            </button>
          </div>
          
          <button
            onClick={createBasketballTopic}
            className="mb-4 bg-purple-600 text-white px-4 py-2 rounded-md hover:bg-purple-700"
          >
            Create "Basketball" Topic
          </button>
          
          {topics.length === 0 ? (
            <p className="text-gray-500">No topics found for this course.</p>
          ) : (
            <ul className="space-y-2">
              {topics.map(topic => (
                <li key={topic.id} className="flex items-center justify-between p-3 bg-gray-100 rounded-md">
                  <span>{topic.title}</span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => testAssistantDelete(topic.title)}
                      className="bg-yellow-500 text-white p-2 rounded-md hover:bg-yellow-600"
                      title="Test with AI Assistant"
                    >
                      <FaSearch />
                    </button>
                    <button
                      onClick={() => deleteTopic(topic.id, topic.title)}
                      className="bg-red-500 text-white p-2 rounded-md hover:bg-red-600"
                    >
                      <FaTrash />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      
      {loading && (
        <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50">
          <div className="bg-white p-4 rounded-md">Loading...</div>
        </div>
      )}
    </div>
  );
} 