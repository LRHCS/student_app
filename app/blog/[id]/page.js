'use client'

import { useEffect, useState, use } from 'react';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import Link from 'next/link';
import { FiArrowLeft, FiCalendar, FiTag } from 'react-icons/fi';
import { format } from 'date-fns';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const BlogPost = ({ params }) => {
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const supabase = createClientComponentClient();
  let useparams = use(params);
  const id = useparams.id;

  useEffect(() => {
    const fetchPost = async () => {
      const { data, error } = await supabase
        .from('blogs')
        .select('*')
        .eq('id', id)
        .single();

      if (error) {
        setError('Failed to load blog post');
        setLoading(false);
        return;
      }

      setPost(data);
      setLoading(false);
    };

    fetchPost();
  }, [id, supabase]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 py-12">
        <div className="container mx-auto px-4">
          <div className="text-center text-gray-600">Loading...</div>
        </div>
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="min-h-screen bg-gray-50 py-12">
        <div className="container mx-auto px-4">
          <div className="text-center text-red-600">{error || 'Post not found'}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <article className="container mx-auto px-4 max-w-4xl">
        {/* Back Link */}
        <Link 
          href="/blog" 
          className="inline-flex items-center text-violet-600 hover:text-violet-700 transition-colors duration-200 mb-8 group"
        >
          <FiArrowLeft className="w-5 h-5 mr-2 group-hover:-translate-x-1 transition-transform duration-200" />
          <span className="font-medium">Back to Blog</span>
        </Link>

        {/* Cover Image */}
        {post.cover_img && (
          <div className="aspect-w-16 aspect-h-9 mb-8 rounded-xl overflow-hidden">
            <img 
              src={post.cover_img}
              alt={`Cover image for ${post.title}`}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        {/* Tags */}
        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-6">
            {post.tags.map(tag => (
              <Link
                key={tag}
                href={`/blog?tag=${tag}`}
                className="bg-violet-100 text-violet-700 px-4 py-1 rounded-full text-sm font-medium hover:bg-violet-200 transition-colors duration-200"
              >
                <FiTag className="inline-block mr-1.5 w-4 h-4" />
                {tag}
              </Link>
            ))}
          </div>
        )}

        {/* Date */}
        <div className="flex items-center text-gray-500 text-sm mb-8">
          <FiCalendar className="mr-1.5" />
          <time dateTime={post.created_at}>
            {format(new Date(post.created_at), 'MMMM dd, yyyy')}
          </time>
        </div>

        {/* Content */}
        <div className="prose prose-lg max-w-none">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              h1: ({node, ...props}) => <h1 className="text-4xl font-bold text-gray-900 mb-8" {...props} />,
              h2: ({node, ...props}) => <h2 className="text-3xl font-bold text-gray-800 mt-12 mb-6" {...props} />,
              h3: ({node, ...props}) => <h3 className="text-2xl font-bold text-gray-800 mt-8 mb-4" {...props} />,
              p: ({node, ...props}) => <p className="text-gray-600 mb-6 leading-relaxed" {...props} />,
              ul: ({node, ...props}) => <ul className="list-disc list-inside mb-6 text-gray-600" {...props} />,
              ol: ({node, ...props}) => <ol className="list-decimal list-inside mb-6 text-gray-600" {...props} />,
              li: ({node, ...props}) => <li className="mb-2" {...props} />,
              a: ({node, ...props}) => <a className="text-violet-600 hover:text-violet-700 underline" {...props} />,
              blockquote: ({node, ...props}) => (
                <blockquote className="border-l-4 border-violet-200 pl-4 italic text-gray-700 my-6" {...props} />
              ),
              code: ({node, inline, ...props}) => 
                inline ? 
                  <code className="bg-gray-100 rounded px-1 py-0.5 text-sm font-mono text-violet-700" {...props} /> :
                  <code className="block bg-gray-100 rounded-lg p-4 text-sm font-mono text-violet-700 whitespace-pre-wrap" {...props} />,
            }}
          >
            {post.content}
          </ReactMarkdown>
        </div>
      </article>
    </div>
  );
};

export default BlogPost; 