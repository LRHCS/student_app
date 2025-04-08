import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';

export default async function sitemap() {
  const baseUrl = 'https://learnindoo.com';
  const supabase = createServerComponentClient({ cookies });

  // Get all blog posts to include in the sitemap
  const { data: blogPosts } = await supabase
    .from('blogs')
    .select('id, created_at, updated_at')
    .order('created_at', { ascending: false });

  // Create blog post entries for the sitemap
  const blogPostsUrls = blogPosts?.map((post) => ({
    url: `${baseUrl}/blog/${post.id}`,
    lastModified: new Date(post.updated_at || post.created_at).toISOString(),
    changeFrequency: 'weekly',
    priority: 0.7,
  })) || [];

  return [
    {
      url: baseUrl,
      lastModified: new Date().toISOString(),
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${baseUrl}/login`,
      lastModified: new Date().toISOString(),
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/dashboard`,
      lastModified: new Date().toISOString(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/ai-assistant`,
      lastModified: new Date().toISOString(),
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/profile-setup`,
      lastModified: new Date().toISOString(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${baseUrl}/verify-invite`,
      lastModified: new Date().toISOString(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/blog`,
      lastModified: new Date().toISOString(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    // Include all blog posts in the sitemap
    ...blogPostsUrls,
  ];
} 