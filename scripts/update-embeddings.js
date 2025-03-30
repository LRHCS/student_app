#!/usr/bin/env node

/**
 * Script to update embeddings for existing content
 * 
 * Usage:
 *   node update-embeddings.js --type=lessons|exams --limit=100 
 */

// Load environment variables first, before any other code
const dotenv = require('dotenv');
const path = require('path');
const crypto = require('crypto');

// Configure dotenv to use .env.local
dotenv.config({
  path: path.resolve(process.cwd(), '.env.local')
});

const { createClient } = require('@supabase/supabase-js');
const { program } = require('commander');

// Parse command line arguments
program
  .option('-t, --type <type>', 'content type (lessons or exams)', 'lessons')
  .option('-l, --limit <number>', 'maximum number of items to process', parseInt, 100)
  .option('-o, --offset <number>', 'offset to start from', parseInt, 0)
  .option('-f, --force', 'force update existing embeddings')
  .parse(process.argv);

const options = program.opts();

// Debug environment variables (without showing values)
console.log('Environment variables check:');
console.log('- NEXT_PUBLIC_SUPABASE_URL:', !!process.env.NEXT_PUBLIC_SUPABASE_URL);
console.log('- NEXT_PUBLIC_SUPABASE_ANON_KEY:', !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

// Create Supabase client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

// Generate placeholder embedding for text
// This creates a deterministic vector based on the content
function generatePlaceholderEmbedding(text) {
  if (!text || typeof text !== 'string' || text.trim() === '') {
    console.warn('Empty or invalid text provided for embedding generation');
    return null;
  }

  try {
    console.log('Generating placeholder embedding vector...');
    
    // Create a hash of the text to ensure deterministic vectors
    const hash = crypto.createHash('sha256').update(text).digest('hex');
    
    // Generate a deterministic vector of 1536 dimensions (standard embedding size)
    const vector = new Array(1536).fill(0);
    
    // Fill the vector based on the hash
    for (let i = 0; i < hash.length - 1; i++) {
      const value = parseInt(hash.substring(i, i + 2), 16);
      const position = i * (1536 / hash.length);
      if (position < 1536) {
        vector[Math.floor(position)] = (value / 255) * 2 - 1; // Scale to range [-1, 1]
      }
    }
    
    // Normalize the vector (so it has unit length)
    const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
    const normalizedVector = vector.map(val => val / magnitude);
    
    return normalizedVector;
  } catch (error) {
    console.error('Error generating placeholder embedding:', error.message);
    return null;
  }
}

// Update lessons embeddings
async function updateLessonsEmbeddings(limit, offset, force) {
  console.log(`Processing lessons (limit: ${limit}, offset: ${offset}, force: ${force})`);

  // Build query
  let query = supabase
    .from('lessons')
    .select('id, content, summary, prestudy')
    .range(offset, offset + limit - 1)
    .order('updated_at', { ascending: false });

  // Skip items with existing embeddings unless force update
  if (!force) {
    query = query.or('content_embedding.is.null,summary_embedding.is.null,prestudy_embedding.is.null');
  }

  const { data: lessons, error } = await query;

  if (error) {
    console.error('Error fetching lessons:', error.message);
    return { processed: 0, updated: 0, failed: 0 };
  }

  console.log(`Found ${lessons.length} lessons to process`);

  let updated = 0;
  let failed = 0;

  for (let i = 0; i < lessons.length; i++) {
    const lesson = lessons[i];
    console.log(`Processing lesson ${i + 1}/${lessons.length} (ID: ${lesson.id})`);

    try {
      const updateData = {};
      
      // Generate content embedding if content exists
      if (lesson.content && (force || !lesson.content_embedding)) {
        const embedding = generatePlaceholderEmbedding(lesson.content);
        if (embedding) {
          updateData.content_embedding = embedding;
        }
      }
      
      // Generate summary embedding if summary exists
      if (lesson.summary && (force || !lesson.summary_embedding)) {
        const embedding = generatePlaceholderEmbedding(lesson.summary);
        if (embedding) {
          updateData.summary_embedding = embedding;
        }
      }
      
      // Generate prestudy embedding if prestudy exists
      if (lesson.prestudy && (force || !lesson.prestudy_embedding)) {
        const embedding = generatePlaceholderEmbedding(lesson.prestudy);
        if (embedding) {
          updateData.prestudy_embedding = embedding;
        }
      }
      
      // Update lesson with embeddings
      if (Object.keys(updateData).length > 0) {
        updateData.updated_at = new Date().toISOString();
        
        const { error: updateError } = await supabase
          .from('lessons')
          .update(updateData)
          .eq('id', lesson.id);
        
        if (updateError) {
          console.error(`Failed to update lesson ${lesson.id}:`, updateError.message);
          failed++;
        } else {
          console.log(`Updated lesson ${lesson.id} with embeddings`);
          updated++;
        }
      } else {
        console.log(`No updates needed for lesson ${lesson.id}`);
      }
    } catch (error) {
      console.error(`Error processing lesson ${lesson.id}:`, error.message);
      failed++;
    }
  }

  return { processed: lessons.length, updated, failed };
}

// Update courses embeddings
async function updateCoursesEmbeddings(limit, offset, force) {
  console.log(`Processing courses (limit: ${limit}, offset: ${offset}, force: ${force})`);

  // Build query
  let query = supabase
    .from('courses')
    .select('id, title')
    .range(offset, offset + limit - 1)
    .order('updated_at', { ascending: false });

  // Skip items with existing embeddings unless force update
  if (!force) {
    query = query.is('title_embedding', null);
  }

  const { data: courses, error } = await query;

  if (error) {
    console.error('Error fetching courses:', error.message);
    return { processed: 0, updated: 0, failed: 0 };
  }

  console.log(`Found ${courses.length} courses to process`);

  let updated = 0;
  let failed = 0;

  for (let i = 0; i < courses.length; i++) {
    const course = courses[i];
    console.log(`Processing course ${i + 1}/${courses.length} (ID: ${course.id})`);

    if (!course.title) {
      console.log(`Skipping course ${course.id} (no title)`);
      continue;
    }

    try {
      // Generate embedding for title
      const embedding = generatePlaceholderEmbedding(course.title);
      
      if (!embedding) {
        console.error(`Failed to generate embedding for course ${course.id}`);
        failed++;
        continue;
      }
      
      // Update the course with the new embedding
      const { error: updateError } = await supabase
        .from('courses')
        .update({
          title_embedding: embedding,
          updated_at: new Date().toISOString()
        })
        .eq('id', course.id);
      
      if (updateError) {
        console.error(`Failed to update course ${course.id}:`, updateError.message);
        failed++;
      } else {
        console.log(`Updated course ${course.id} with embedding`);
        updated++;
      }
    } catch (error) {
      console.error(`Error processing course ${course.id}:`, error.message);
      failed++;
    }
  }

  return { processed: courses.length, updated, failed };
}

// Update topics embeddings
async function updateTopicsEmbeddings(limit, offset, force) {
  console.log(`Processing topics (limit: ${limit}, offset: ${offset}, force: ${force})`);

  // Build query
  let query = supabase
    .from('topics')
    .select('id, title')
    .range(offset, offset + limit - 1)
    .order('updated_at', { ascending: false });

  // Skip items with existing embeddings unless force update
  if (!force) {
    query = query.is('title_embedding', null);
  }

  const { data: topics, error } = await query;

  if (error) {
    console.error('Error fetching topics:', error.message);
    return { processed: 0, updated: 0, failed: 0 };
  }

  console.log(`Found ${topics.length} topics to process`);

  let updated = 0;
  let failed = 0;

  for (let i = 0; i < topics.length; i++) {
    const topic = topics[i];
    console.log(`Processing topic ${i + 1}/${topics.length} (ID: ${topic.id})`);

    if (!topic.title) {
      console.log(`Skipping topic ${topic.id} (no title)`);
      continue;
    }

    try {
      // Generate embedding for title
      const embedding = generatePlaceholderEmbedding(topic.title);
      
      if (!embedding) {
        console.error(`Failed to generate embedding for topic ${topic.id}`);
        failed++;
        continue;
      }
      
      // Update the topic with the new embedding
      const { error: updateError } = await supabase
        .from('topics')
        .update({
          title_embedding: embedding,
          updated_at: new Date().toISOString()
        })
        .eq('id', topic.id);
      
      if (updateError) {
        console.error(`Failed to update topic ${topic.id}:`, updateError.message);
        failed++;
      } else {
        console.log(`Updated topic ${topic.id} with embedding`);
        updated++;
      }
    } catch (error) {
      console.error(`Error processing topic ${topic.id}:`, error.message);
      failed++;
    }
  }

  return { processed: topics.length, updated, failed };
}

// Modify the existing updateExamsEmbeddings function to handle title embeddings
async function updateExamsEmbeddings(limit, offset, force) {
  console.log(`Processing exams (limit: ${limit}, offset: ${offset}, force: ${force})`);

  // Build query
  let query = supabase
    .from('exams')
    .select('id, flashcards, title')
    .range(offset, offset + limit - 1)
    .order('updated_at', { ascending: false });

  // Skip items with existing embeddings unless force update
  if (!force) {
    query = query.or('flashcards_embedding.is.null,title_embedding.is.null');
  }

  const { data: exams, error } = await query;

  if (error) {
    console.error('Error fetching exams:', error.message);
    return { processed: 0, updated: 0, failed: 0 };
  }

  console.log(`Found ${exams.length} exams to process`);

  let updated = 0;
  let failed = 0;

  for (let i = 0; i < exams.length; i++) {
    const exam = exams[i];
    console.log(`Processing exam ${i + 1}/${exams.length} (ID: ${exam.id})`);

    try {
      const updateData = {};

      // Process flashcards embedding
      if (exam.flashcards) {
        let flashcardsText = '';
        
        if (typeof exam.flashcards === 'string') {
          flashcardsText = exam.flashcards;
        } else if (Array.isArray(exam.flashcards)) {
          flashcardsText = exam.flashcards.map(card => {
            if (typeof card === 'string') return card;
            return `${card.front || ''} ${card.back || ''}`;
          }).join(' ');
        } else if (typeof exam.flashcards === 'object') {
          flashcardsText = JSON.stringify(exam.flashcards);
        }
        
        if (flashcardsText.trim() && (force || !exam.flashcards_embedding)) {
          const embedding = generatePlaceholderEmbedding(flashcardsText);
          if (embedding) {
            updateData.flashcards_embedding = embedding;
          }
        }
      }

      // Process title embedding
      if (exam.title && (force || !exam.title_embedding)) {
        const titleEmbedding = generatePlaceholderEmbedding(exam.title);
        if (titleEmbedding) {
          updateData.title_embedding = titleEmbedding;
        }
      }
      
      // Update the exam if we have new embeddings
      if (Object.keys(updateData).length > 0) {
        updateData.updated_at = new Date().toISOString();
        
        const { error: updateError } = await supabase
          .from('exams')
          .update(updateData)
          .eq('id', exam.id);
        
        if (updateError) {
          console.error(`Failed to update exam ${exam.id}:`, updateError.message);
          failed++;
        } else {
          console.log(`Updated exam ${exam.id} with embeddings`);
          updated++;
        }
      } else {
        console.log(`No updates needed for exam ${exam.id}`);
      }
    } catch (error) {
      console.error(`Error processing exam ${exam.id}:`, error.message);
      failed++;
    }
  }

  return { processed: exams.length, updated, failed };
}

// Modify the main function to handle the new content types
async function main() {
  const { type, limit, offset, force } = program.opts();
  
  console.log('Starting embedding updates with options:', {
    type,
    limit,
    offset,
    force
  });

  let result;
  
  switch (type) {
    case 'lessons':
      result = await updateLessonsEmbeddings(limit, offset, force);
      break;
    case 'exams':
      result = await updateExamsEmbeddings(limit, offset, force);
      break;
    case 'courses':
      result = await updateCoursesEmbeddings(limit, offset, force);
      break;
    case 'topics':
      result = await updateTopicsEmbeddings(limit, offset, force);
      break;
    default:
      console.error('Invalid content type. Must be one of: lessons, exams, courses, topics');
      process.exit(1);
  }
  
  console.log('Update complete:', result);
}

// Run the script
main(); 