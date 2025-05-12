import { NextResponse } from 'next/server';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url');
  const browserlessKey = process.env.BROWSERLESS_API_KEY || '2SIdNjl0jd1mxEGef7b3542dc78281280336b4acdb4bcca29';
  const debug = searchParams.get('debug') === 'true';

  if (!url || !url.includes('quizlet.com')) {
    return NextResponse.json({ error: 'Invalid Quizlet URL' }, { status: 400 });
  }

  try {
    console.log(`Scraping Quizlet URL with BrowserQL: ${url}`);
    
    // Create a BrowserQL query to extract flashcards from Quizlet
    const bqlQuery = `
     mutation FormExample {
  goto(url: "https://quizlet.com/ch/1039026429/vocabulaire-preparatoire-flash-cards/") {
    status
  }
flashcards: mapSelector(selector: "[data-testid='terms-list-term']", timeout: 10000) {
          id
          term: mapSelector(selector: "[data-testid='set-page-term-card-side']:first-child .TermText") {
            front: innerText
          }
          definition: mapSelector(selector: "[data-testid='set-page-term-card-side']:last-child .TermText") {
            back: innerText
          }
        }
        
        fallbackCards: mapSelector(selector: ".sebjgj3", timeout: 2000) {
          id
          term: mapSelector(selector: ".TermText:first-child") {
            front: innerText
          }
          definition: mapSelector(selector: ".TermText:last-child") {
            back: innerText
          }
        }

}
    `;
    
    // Call BrowserQL API
    const response = await fetch(`https://production-ams.browserless.io/chromium/bql?token=${browserlessKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: bqlQuery,
        variables: { url }
      }),
    });
    
    if (!response.ok) {
      console.error(`BrowserQL API error: ${response.status} ${response.statusText}`);
      const errorText = await response.text();
      return NextResponse.json({ 
        error: `Browserless API error: ${response.status}`,
        details: errorText
      }, { status: response.status });
    }
    
    const data = await response.json();
    console.log('BrowserQL response received');
    
    // Check for errors
    if (data.errors) {
      console.error('BrowserQL query errors:', data.errors);
      return NextResponse.json({ 
        error: 'Error scraping Quizlet',
        details: data.errors[0]?.message || 'Unknown BrowserQL error'
      }, { status: 500 });
    }
    
    // Log verification result
    if (data.data?.verify) {
      const verifyResult = data.data.verify;
      console.log(`Cloudflare verification: found=${verifyResult.found}, solved=${verifyResult.solved}, time=${verifyResult.time}ms`);
    }
    
    // Process flashcards from the response
    const flashcards = data.data?.flashcards || [];
    const fallbackCards = data.data?.fallbackCards || [];
    
    // Convert to our expected format
    let words = [];
    
    // Process primary flashcards
    if (flashcards.length > 0) {
      console.log(`Found ${flashcards.length} flashcards`);
      words = flashcards.map(card => ({
        front: card.term?.[0]?.front || '',
        back: card.definition?.[0]?.back || ''
      })).filter(card => card.front && card.back);
    } 
    // Try fallback if needed
    else if (fallbackCards.length > 0) {
      console.log(`Using fallback cards: ${fallbackCards.length} found`);
      words = fallbackCards.map(card => ({
        front: card.term?.[0]?.front || '',
        back: card.definition?.[0]?.back || ''
      })).filter(card => card.front && card.back);
    }
    
    // If no cards found, return error with debug info
    if (words.length === 0) {
      console.warn('No flashcards found in the response');
      const debugInfo = debug ? {
        html: data.data?.html?.html?.substring(0, 10000),
        screenshot: data.data?.screenshot?.base64 ? `data:image/png;base64,${data.data.screenshot.base64}` : null,
        verify: data.data?.verify
      } : {};
      
      return NextResponse.json({
        error: 'No flashcards found on the page.',
        ...debugInfo
      }, { status: 404 });
    }
    
    // Return the results
    const result = { count: words.length, words };
    
    // Add debug info if requested
    if (debug) {
      result.html = data.data?.html?.html?.substring(0, 10000);
      result.screenshot = data.data?.screenshot?.base64 ? `data:image/png;base64,${data.data.screenshot.base64}` : null;
      result.verify = data.data?.verify;
    }
    
    return NextResponse.json(result);
  } catch (err) {
    console.error('Scraping error:', err);
    return NextResponse.json({ 
      error: 'Failed to fetch Quizlet set.',
      details: err.message 
    }, { status: 500 });
  }
} 