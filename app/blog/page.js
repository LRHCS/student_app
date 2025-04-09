'use client' // Needed for useState, useEffect, useSearchParams

import { useState, useEffect, Suspense } from 'react';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { FiTag, FiCalendar, FiSearch, FiX, FiHome } from 'react-icons/fi';
import { format } from 'date-fns';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Script from 'next/script';

// Blog JSON-LD for improved SEO
const BlogJsonLd = () => {
  return (
    <Script id="blog-jsonld" type="application/ld+json" strategy="afterInteractive">
      {JSON.stringify({
        "@context": "https://schema.org",
        "@type": "Blog",
        "name": "Learnindoo Blog - The Everything App with AI, For Students",
        "description": "Explore articles on student productivity, AI study tools, and gamified learning to enhance your educational experience.",
        "url": "https://learnindoo.com/blog",
        "publisher": {
          "@type": "Organization",
          "name": "Learnindoo",
          "logo": {
            "@type": "ImageObject",
            "url": "https://learnindoo.com/icons/web-app-manifest-512x512.png"
          }
        }
      })}
    </Script>
  );
};

// Component to display a single blog card
const BlogCard = ({ post }) => {
  // Get first 150 characters of the plain text content for excerpt
  const plainTextContent = post.content.replace(/[#*`]/g, '');
  const excerpt = plainTextContent.substring(0, 150) + '...';
  
  return (
    <Link href={`/blog/${post.id}`} className="block group bg-white rounded-xl shadow-md hover:shadow-lg transition-shadow duration-300 overflow-hidden border border-gray-100">
      {post.cover_img && (
        <div className="aspect-w-16 aspect-h-9 overflow-hidden">
          <img 
            src={post.cover_img}
            alt={`Cover image for ${post.title}`}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </div>
      )}
      <div className="p-6">
        {/* Tags */}
        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3">
            {post.tags.map(tag => (
              <span key={tag} className="bg-violet-100 text-violet-700 px-3 py-1 rounded-full text-xs font-medium">
                #{tag}
              </span>
            ))}
          </div>
        )}
        {/* Title */}
        <h2 className="text-xl font-bold text-gray-900 mb-3 group-hover:text-violet-600 transition-colors duration-200 line-clamp-2">
          <ReactMarkdown 
            remarkPlugins={[remarkGfm]}
            components={{
              p: ({node, ...props}) => <span {...props}/>,
              h1: ({node, ...props}) => <span {...props}/>,
              h2: ({node, ...props}) => <span {...props}/>
            }}
          >
            {post.title}
          </ReactMarkdown>
        </h2>
        {/* Excerpt */}
        <p className="text-gray-600 mb-4 text-sm line-clamp-3">{excerpt}</p>
        {/* Date */}
        <div className="flex items-center text-gray-400 text-xs">
          <FiCalendar className="mr-1.5" />
          <span>{format(new Date(post.created_at), 'MMMM dd, yyyy')}</span>
        </div>
      </div>
    </Link>
  );
};

// Main Blog List Component (Client Component)
const BlogList = () => {
  const supabase = createClientComponentClient();
  const searchParams = useSearchParams();
  const [posts, setPosts] = useState([]);
  const [allTags, setAllTags] = useState([]);
  const [selectedTag, setSelectedTag] = useState(searchParams.get('tag') || null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filter posts based on search query and selected tag
  const filteredPosts = posts.filter(post => {
    const matchesSearch = searchQuery === '' || 
      post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.content.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTag = !selectedTag || (post.tags && post.tags.includes(selectedTag));
    return matchesSearch && matchesTag;
  });

  const handleTagClick = (tag) => {
    setSelectedTag(selectedTag === tag ? null : tag);
  };

  useEffect(() => {
    const fetchPostsAndTags = async () => {
      setLoading(true);
      setError(null);
      
      const { data: fetchedPosts, error: postsError } = await supabase
        .from('blogs')
        .select('*')
        .order('created_at', { ascending: false });

      if (postsError) {
        console.error('Error fetching posts:', postsError);
        setError('Failed to load posts. Please try again later.');
        setPosts([]);
      } else {
        setPosts(fetchedPosts || []);
        const tagsSet = new Set();
        fetchedPosts?.forEach(post => {
          post.tags?.forEach(tag => tagsSet.add(tag));
        });
        setAllTags(Array.from(tagsSet).sort());
      }
      setLoading(false);
    };

    fetchPostsAndTags();
  }, [supabase]);

  return (
    <div className="min-h-screen bg-gray-50 py-12 md:py-20">
      <div className="container mx-auto px-4">
        {/* Header */}
        <div className="text-center mb-12 md:mb-16">
          <Link 
            href="/" 
            className="inline-flex items-center text-violet-600 hover:text-violet-700 transition-colors duration-200 mb-6 group"
          >
            <FiHome className="w-5 h-5 mr-2 group-hover:-translate-x-1 transition-transform duration-200" />
            <span className="font-medium">Back to Home</span>
          </Link>
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">Learnindoo Blog</h1>
          <p className="text-lg md:text-xl text-gray-600 max-w-2xl mx-auto">
            Insights, tips, and updates on student productivity, AI study tools, and gamified learning.
          </p>
        </div>

        {/* Search Bar */}
        <div className="mb-8">
          <div className="max-w-2xl mx-auto">
            <div className="relative">
              <input
                type="text"
                placeholder="Search articles..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-3 pl-12 rounded-xl border border-gray-200 focus:border-violet-500 focus:ring-2 focus:ring-violet-200 transition-all duration-200 bg-white shadow-sm"
              />
              <FiSearch className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Filters (Tags) */}
        {allTags.length > 0 && (
          <div className="mb-12">
            <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
              <FiTag className="mr-2" /> Filter by Tag
            </h3>
            <div className="flex flex-wrap gap-3">
              {allTags.map(tag => (
                <button
                  key={tag}
                  onClick={() => handleTagClick(tag)}
                  className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 flex items-center ${selectedTag === tag
                      ? 'bg-violet-600 text-white shadow-md'
                      : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200'
                    }`}
                >
                  {tag}
                  {selectedTag === tag && <FiX className="ml-2 w-4 h-4" />}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Blog Grid */}
        {error ? (
          <div className="text-center text-red-600 py-8">{error}</div>
        ) : loading ? (
          <div className="text-center text-gray-600 py-8">Loading posts...</div>
        ) : filteredPosts.length === 0 ? (
          <div className="text-center text-gray-600 py-8">
            {searchQuery || selectedTag ? 'No posts found matching your criteria.' : 'No posts available.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredPosts.map(post => (
              <BlogCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// Wrap BlogList in Suspense because it uses useSearchParams
const BlogPage = () => {
  return (
    <>
      <BlogJsonLd />
      <Suspense fallback={<div>Loading tags...</div>}> {/* Basic fallback */}
        <BlogList />
      </Suspense>
    </>
  );
};

export default BlogPage; 