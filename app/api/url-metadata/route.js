import { NextResponse } from 'next/server';

/**
 * API route to fetch metadata from URLs
 * This extracts title, description, and image from a URL using meta tags
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const url = searchParams.get('url');

    if (!url) {
      return NextResponse.json({ error: 'URL parameter is required' }, { status: 400 });
    }

    // Fetch the HTML content of the URL
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; NotesApp/1.0; +https://studentapp.com)'
      }
    });

    if (!response.ok) {
      return NextResponse.json({ error: 'Failed to fetch URL' }, { status: response.status });
    }

    const html = await response.text();

    // Extract metadata using regex
    const metadata = {
      title: extractMetaContent(html, 'title') || 
             extractMetaContent(html, 'og:title') || 
             extractMetaContent(html, 'twitter:title'),
      description: extractMetaContent(html, 'description') || 
                  extractMetaContent(html, 'og:description') || 
                  extractMetaContent(html, 'twitter:description'),
      image: extractMetaContent(html, 'og:image') || 
             extractMetaContent(html, 'twitter:image'),
      url: extractMetaContent(html, 'og:url') || url
    };

    return NextResponse.json(metadata);
  } catch (error) {
    console.error('Error fetching URL metadata:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/**
 * Extract content from meta tags in HTML
 */
function extractMetaContent(html, property) {
  // Extract content from meta tags 
  let metaMatch;
  
  // Check for meta property (Open Graph style)
  metaMatch = html.match(new RegExp(`<meta\\s+property=["\']${property}["\']\\s+content=["\'](.*?)["\'](\\s+)?\/?>`));
  if (metaMatch) return metaMatch[1];
  
  // Check for meta name (traditional style)
  metaMatch = html.match(new RegExp(`<meta\\s+name=["\']${property}["\']\\s+content=["\'](.*?)["\'](\\s+)?\/?>`));
  if (metaMatch) return metaMatch[1];
  
  // Special case for title tag
  if (property === 'title') {
    metaMatch = html.match(/<title>(.*?)<\/title>/i);
    if (metaMatch) return metaMatch[1];
  }
  
  return null;
} 