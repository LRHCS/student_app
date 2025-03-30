#!/usr/bin/env node

/**
 * Script to fill all vector columns in the database with embeddings
 * Run with: node fill-embeddings.js
 */

import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: '.env.local' });

// Initialize Supabase client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

/**
 * Generates a deterministic embedding vector
 * @param {string} text - Input text
 * @returns {number[]} - 1536-dimensional vector
 */
function generateEmbedding(text) {
  if (!text || typeof text !== 'string' || text.trim() === '') {
    return null;
  }

  try {
    // Create a hash of the text
    const hash = crypto.createHash('sha256').update(text).digest('hex');
    
    // Generate a 1536-dimensional vector
    const vector = new Array(1536).fill(0);
    
    // Fill vector based on hash
    for (let i = 0; i < hash.length - 1; i++) {
      const value = parseInt(hash.substring(i, i + 2), 16);
      const position = i * (1536 / hash.length);
      if (position < 1536) {
        vector[Math.floor(position)] = (value / 255) * 2 - 1;
      }
    }
    
    // Normalize the vector
    const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
    return vector.map(val => val / magnitude);
  } catch (error) {
    console.error('Error generating embedding:', error);
    return null;
  }
}

/**
 * Updates lesson embeddings
 */
async function updateLessons() {
  console.log('Updating lesson embeddings...');
  
  const { data: lessons, error } = await supabase
    .from('lessons')
    .select('id, content, summary, prestudy')
    .is('content_embedding', null);
  
  if (error) {
    console.error('Error fetching lessons:', error);
    return;
  }
  
  console.log(`Found ${lessons.length} lessons to update`);
  
  for (const lesson of lessons) {
    const updates = {};
    
    if (lesson.content) {
      updates.content_embedding = generateEmbedding(lesson.content);
    }
    if (lesson.summary) {
      updates.summary_embedding = generateEmbedding(lesson.summary);
    }
    if (lesson.prestudy) {
      updates.prestudy_embedding = generateEmbedding(lesson.prestudy);
    }
    
    if (Object.keys(updates).length > 0) {
      const { error: updateError } = await supabase
        .from('lessons')
        .update(updates)
        .eq('id', lesson.id);
      
      if (updateError) {
        console.error(`Error updating lesson ${lesson.id}:`, updateError);
      } else {
        console.log(`Updated lesson ${lesson.id}`);
      }
    }
  }
}

/**
 * Updates exam embeddings
 */
async function updateExams() {
  console.log('Updating exam embeddings...');
  
  const { data: exams, error } = await supabase
    .from('exams')
    .select('id, title, flashcards')
    .or('flashcards_embedding.is.null,title_embedding.is.null');
  
  if (error) {
    console.error('Error fetching exams:', error);
    return;
  }
  
  console.log(`Found ${exams.length} exams to update`);
  
  for (const exam of exams) {
    const updates = {};
    
    if (exam.title) {
      updates.title_embedding = generateEmbedding(exam.title);
    }
    
    if (exam.flashcards) {
      let flashcardsText = '';
      if (typeof exam.flashcards === 'string') {
        flashcardsText = exam.flashcards;
      } else if (Array.isArray(exam.flashcards)) {
        flashcardsText = exam.flashcards
          .map(card => `${card.front || ''} ${card.back || ''}`)
          .join(' ');
      } else if (typeof exam.flashcards === 'object') {
        flashcardsText = JSON.stringify(exam.flashcards);
      }
      
      if (flashcardsText.trim()) {
        updates.flashcards_embedding = generateEmbedding(flashcardsText);
      }
    }
    
    if (Object.keys(updates).length > 0) {
      const { error: updateError } = await supabase
        .from('exams')
        .update(updates)
        .eq('id', exam.id);
      
      if (updateError) {
        console.error(`Error updating exam ${exam.id}:`, updateError);
      } else {
        console.log(`Updated exam ${exam.id}`);
      }
    }
  }
}

/**
 * Updates course embeddings
 */
async function updateCourses() {
  console.log('Updating course embeddings...');
  
  const { data: courses, error } = await supabase
    .from('courses')
    .select('id, title')
    .is('title_embedding', null);
  
  if (error) {
    console.error('Error fetching courses:', error);
    return;
  }
  
  console.log(`Found ${courses.length} courses to update`);
  
  for (const course of courses) {
    if (course.title) {
      const titleEmbedding = generateEmbedding(course.title);
      
      if (titleEmbedding) {
        const { error: updateError } = await supabase
          .from('courses')
          .update({ title_embedding: titleEmbedding })
          .eq('id', course.id);
        
        if (updateError) {
          console.error(`Error updating course ${course.id}:`, updateError);
        } else {
          console.log(`Updated course ${course.id}`);
        }
      }
    }
  }
}

/**
 * Updates topic embeddings
 */
async function updateTopics() {
  console.log('Updating topic embeddings...');
  
  const { data: topics, error } = await supabase
    .from('topics')
    .select('id, title')
    .is('title_embedding', null);
  
  if (error) {
    console.error('Error fetching topics:', error);
    return;
  }
  
  console.log(`Found ${topics.length} topics to update`);
  
  for (const topic of topics) {
    if (topic.title) {
      const titleEmbedding = generateEmbedding(topic.title);
      
      if (titleEmbedding) {
        const { error: updateError } = await supabase
          .from('topics')
          .update({ title_embedding: titleEmbedding })
          .eq('id', topic.id);
        
        if (updateError) {
          console.error(`Error updating topic ${topic.id}:`, updateError);
        } else {
          console.log(`Updated topic ${topic.id}`);
        }
      }
    }
  }
}

/**
 * Main function to run all updates
 */
async function main() {
  try {
    console.log('Starting embedding updates...');
    
    await updateLessons();
    await updateExams();
    await updateCourses();
    await updateTopics();
    
    console.log('Finished updating all embeddings');
  } catch (error) {
    console.error('Error in main process:', error);
  }
}

// Run the script
main(); 