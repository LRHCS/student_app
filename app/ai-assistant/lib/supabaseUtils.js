import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';

/**
 * Database utilities for AI assistant CRUD operations
 */

// Initialize Supabase client
export const getSupabaseClient = () => {
  const cookieStore = cookies();
  return createRouteHandlerClient({ cookies: () => cookieStore });
};

// Get current user session
export async function getUserSession(supabase) {
  try {
    // First check if we have an active session already
    const { data: { session } } = await supabase.auth.getSession();
    if (session) return session;

    // If no active session, try to get from cookies
    if (typeof window === 'undefined') {
      // Server-side
      const { cookies } = await import('next/headers');
      const cookieStore = cookies();
      const authToken = await cookieStore.get('sb-siglbwbluylsmskszxza-auth-token');
      
      if (authToken) {
        // Use the token to restore the session
        const { data: { session } } = await supabase.auth.getSession();
        return session;
      }
    }
    
    return null;
  } catch (error) {
    console.error('Error getting user session:', error);
    return null;
  }
}

// Courses CRUD operations
export const coursesAPI = {
  getAll: async (supabase, userId) => {
    const { data, error } = await supabase
      .from('courses')
      .select('*')
      .eq('uid', userId)
      .order('order', { ascending: true });
    
    if (error) throw new Error(`Error fetching courses: ${error.message}`);
    return data;
  },
  
  getById: async (supabase, courseId) => {
    const { data, error } = await supabase
      .from('courses')
      .select('*')
      .eq('id', courseId)
      .single();
    
    if (error) throw new Error(`Error fetching course: ${error.message}`);
    return data;
  },
  
  create: async (supabase, userId, courseData) => {
    const { data, error } = await supabase
      .from('courses')
      .insert({
        title: courseData.title,
        uid: userId,
        order: courseData.order || 0
      })
      .select()
      .single();
    
    if (error) throw new Error(`Error creating course: ${error.message}`);
    return data;
  },
  
  update: async (supabase, courseId, courseData) => {
    const { data, error } = await supabase
      .from('courses')
      .update({
        title: courseData.title,
        order: courseData.order
      })
      .eq('id', courseId)
      .select()
      .single();
    
    if (error) throw new Error(`Error updating course: ${error.message}`);
    return data;
  },
  
  delete: async (supabase, courseId) => {
    const { error } = await supabase
      .from('courses')
      .delete()
      .eq('id', courseId);
    
    if (error) throw new Error(`Error deleting course: ${error.message}`);
    return { success: true };
  }
};

// Topics CRUD operations
export const topicsAPI = {
  async getAll(supabase, courseId, userId) {
    try {
      console.log(`Fetching topics for courseId: ${courseId}, userId: ${userId}`);
      
      let query = supabase
        .from('topics')
        .select('*')
        .order('title', { ascending: true });
      
      // If courseId is provided, filter by course
      if (courseId) {
        query = query.eq('course_id', courseId);
      }
      
      // If userId is provided, filter by user
      if (userId) {
        query = query.eq('uid', userId);
      }
      
      const { data, error } = await query;
      
      if (error) {
        console.error('Error fetching topics:', error);
        return [];
      }
      
      console.log(`Found ${data?.length || 0} topics`);
      return data || [];
    } catch (error) {
      console.error('Unexpected error in topicsAPI.getAll:', error);
      return [];
    }
  },
  
  async getById(supabase, id) {
    try {
      console.log(`Fetching topic with id: ${id}`);
      const { data, error } = await supabase
        .from('topics')
        .select('*')
        .eq('id', id)
        .single();
      
      if (error) {
        console.error('Error fetching topic by id:', error);
        return null;
      }
      
      return data;
    } catch (error) {
      console.error('Unexpected error in topicsAPI.getById:', error);
      return null;
    }
  },
  
  async create(supabase, userId, { title, courseId }) {
    try {
      console.log(`Creating topic "${title}" for courseId: ${courseId}`);
      
      if (!courseId) {
        throw new Error('A course ID is required to create a topic');
      }
      
      const { data, error } = await supabase
        .from('topics')
        .insert({
          title,
          course_id: courseId,
          uid: userId
        })
        .select()
        .single();
      
      if (error) {
        console.error('Error creating topic:', error);
        throw new Error(error.message);
      }
      
      console.log('Created topic successfully:', data);
      return data;
    } catch (error) {
      console.error('Unexpected error in topicsAPI.create:', error);
      throw error;
    }
  },
  
  async update(supabase, id, updateData) {
    try {
      console.log(`Updating topic ${id} with:`, updateData);
      
      // Convert courseId to course_id if needed
      if (updateData.courseId && !updateData.course_id) {
        updateData.course_id = updateData.courseId;
        delete updateData.courseId;
      }
      
      const { data, error } = await supabase
        .from('topics')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();
      
      if (error) {
        console.error('Error updating topic:', error);
        throw new Error(error.message);
      }
      
      console.log('Updated topic successfully:', data);
      return data;
    } catch (error) {
      console.error('Unexpected error in topicsAPI.update:', error);
      throw error;
    }
  },
  
  async delete(supabase, id) {
    try {
      console.log(`Deleting topic with id: ${id}`);
      
      // First get the topic to confirm it exists
      const topic = await this.getById(supabase, id);
      if (!topic) {
        throw new Error(`Topic with ID ${id} not found`);
      }
      
      const { error } = await supabase
        .from('topics')
        .delete()
        .eq('id', id);
      
      if (error) {
        console.error('Error deleting topic:', error);
        throw new Error(error.message);
      }
      
      console.log('Topic deleted successfully');
      return true;
    } catch (error) {
      console.error('Unexpected error in topicsAPI.delete:', error);
      throw error;
    }
  }
};

// Lessons CRUD operations
export const lessonsAPI = {
  getAll: async (supabase, userId, topicId) => {
    const query = supabase
      .from('lessons')
      .select('*')
      .eq('uid', userId);
    
    if (topicId) {
      query.eq('topic_id', topicId);
    }
    
    const { data, error } = await query;
    if (error) throw new Error(`Error fetching lessons: ${error.message}`);
    return data;
  },
  
  getById: async (supabase, lessonId) => {
    try {
      console.log(`Fetching lesson with id: ${lessonId}`);
      const { data, error } = await supabase
        .from('lessons')
        .select('*')
        .eq('id', lessonId)
        .single();
      
      if (error) {
        console.error('Error fetching lesson by id:', error);
        return null;
      }
      
      return data;
    } catch (error) {
      console.error('Unexpected error in lessonsAPI.getById:', error);
      return null;
    }
  },
  
  create: async (supabase, userId, lessonData) => {
    const { data, error } = await supabase
      .from('lessons')
      .insert({
        title: lessonData.title,
        uid: userId,
        topic_id: lessonData.topicId,
        order: lessonData.order || 0
      })
      .select()
      .single();
    
    if (error) throw new Error(`Error creating lesson: ${error.message}`);
    return data;
  },
  
  update: async (supabase, lessonId, lessonData) => {
    const { data, error } = await supabase
      .from('lessons')
      .update({
        title: lessonData.title,
        topic_id: lessonData.topicId,
        order: lessonData.order
      })
      .eq('id', lessonId)
      .select()
      .single();
    
    if (error) throw new Error(`Error updating lesson: ${error.message}`);
    return data;
  },
  
  delete: async (supabase, lessonId) => {
    const { error } = await supabase
      .from('lessons')
      .delete()
      .eq('id', lessonId);
    
    if (error) throw new Error(`Error deleting lesson: ${error.message}`);
    return { success: true };
  }
};