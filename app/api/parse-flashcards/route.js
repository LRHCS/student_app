import { NextResponse } from 'next/server';
import Papa from 'papaparse';

export async function POST(request) {
  try {
    const body = await request.json();
    const rawText = body?.text;

    if (!rawText) {
      return NextResponse.json({ error: 'Missing "text" in request body.' }, { status: 400 });
    }

    // Parse using PapaParse to handle quoted values properly
    const parsed = Papa.parse(rawText, {
      delimiter: '\t',
      skipEmptyLines: true,
    });

    const flashcards = [];

    for (const row of parsed.data) {
      // Skip if row doesn't have at least 2 columns
      if (!row || row.length < 2) continue;

      const [questionRaw, answerRaw] = row;

      if (!questionRaw || !answerRaw) continue;

      const cleanHTML = (html) =>
        html
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/\[sound:[^\]]+\]/g, '')
          .trim();

      const question = cleanHTML(questionRaw);
      const answer = cleanHTML(answerRaw);

      // Skip entries where question and answer are identical or empty
      if (!question || !answer || question === answer) continue;

      // Just return the question and answer pair
      flashcards.push({
        question,
        answer
      });
    }

    return NextResponse.json({ 
      flashcards,
      count: flashcards.length
    });
  } catch (error) {
    console.error('Error parsing flashcards:', error);
    return NextResponse.json({ 
      error: 'Failed to parse flashcards',
      message: error.message 
    }, { status: 500 });
  }
}
