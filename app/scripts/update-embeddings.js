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

// Update exams embeddings using same approach
async function updateExamsEmbeddings(limit, offset, force) {
  console.log(`Processing exams (limit: ${limit}, offset: ${offset}, force: ${force})`);

  // Build query
  let query = supabase
    .from('exams')
    .select('id, flashcards')
    .range(offset, offset + limit - 1)
    .order('updated_at', { ascending: false });

  // Skip items with existing embeddings unless force update
  if (!force) {
    query = query.is('flashcards_embedding', null);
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

    if (!exam.flashcards) {
      console.log(`Skipping exam ${exam.id} (no flashcards)`);
      continue;
    }

    try {
      // Extract text from flashcards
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
      
      if (!flashcardsText.trim()) {
        console.log(`Skipping exam ${exam.id} (empty flashcards text)`);
        continue;
      }
      
      // Generate embedding for flashcards
      const embedding = generatePlaceholderEmbedding(flashcardsText);
      
      if (!embedding) {
        console.error(`Failed to generate embedding for exam ${exam.id}`);
        failed++;
        continue;
      }
      
      // Update the exam with the new embedding
      const { error: updateError } = await supabase
        .from('exams')
        .update({
          flashcards_embedding: embedding,
          updated_at: new Date().toISOString()
        })
        .eq('id', exam.id);
      
      if (updateError) {
        console.error(`Failed to update exam ${exam.id}:`, updateError.message);
        failed++;
      } else {
        console.log(`Updated exam ${exam.id} with embedding`);
        updated++;
      }
    } catch (error) {
      console.error(`Error processing exam ${exam.id}:`, error.message);
      failed++;
    }
  }

  return { processed: exams.length, updated, failed };
}

// Main function
async function main() {
  console.log('Starting embedding update process');
  console.log('----------------------------------');
  
  const startTime = Date.now();

  try {
    let results;
    
    if (options.type === 'lessons') {
      results = await updateLessonsEmbeddings(options.limit, options.offset, options.force);
    } else if (options.type === 'exams') {
      results = await updateExamsEmbeddings(options.limit, options.offset, options.force);
    } else {
      console.error(`Invalid content type: ${options.type}`);
      process.exit(1);
    }
    
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    
    console.log('----------------------------------');
    console.log(`Process completed in ${duration} seconds`);
    console.log(`Items processed: ${results.processed}`);
    console.log(`Items updated: ${results.updated}`);
    console.log(`Items failed: ${results.failed}`);
    
    process.exit(0);
  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  }
}

// Run the script
main(); 