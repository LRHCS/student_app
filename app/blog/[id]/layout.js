import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';

export async function generateMetadata({ params }) {
  // Create a Supabase client for server components
  const supabase = createServerComponentClient({ cookies });
  
  // Fetch the post data
  const { data: post } = await supabase
    .from('blogs')
    .select('*')
    .eq('id', params.id)
    .single();
  
  if (!post) {
    return {
      title: 'Blog Post Not Found - Learnindoo',
      description: 'The requested blog post could not be found.',
    };
  }
  
  // Generate a plain text excerpt for the description
  const plainTextContent = post.content.replace(/[#*`]/g, '');
  const excerpt = plainTextContent.substring(0, 160);
  
  return {
    title: `${post.title} - Learnindoo Blog`,
    description: excerpt,
    openGraph: {
      title: post.title,
      description: excerpt,
      url: `https://learnindoo.com/blog/${post.id}`,
      type: 'article',
      images: post.cover_img ? [{ url: post.cover_img }] : [],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default function BlogPostLayout({ children }) {
  return <>{children}</>;
} 