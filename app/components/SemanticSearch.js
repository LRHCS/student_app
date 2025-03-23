import { useState } from 'react';
import { useSupabaseClient } from '@supabase/auth-helpers-react';
import { generateEmbedding } from '../utils/embeddingUtils';
import { FiSearch, FiLoader, FiFileText, FiEdit, FiBookOpen } from 'react-icons/fi';

const SemanticSearch = ({ 
  onResultSelect, 
  searchType = 'lessons',  // 'lessons' or 'exams'
  placeholder = 'Search your content...',
  maxResults = 5
}) => {
  const supabase = useSupabaseClient();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState(null);

  // Perform semantic search
  const performSearch = async (e) => {
    e.preventDefault();
    
    if (!query.trim()) return;
    
    setIsSearching(true);
    setError(null);
    
    try {
      // Generate embedding for the search query
      const embedding = await generateEmbedding(query);
      
      if (!embedding) {
        throw new Error('Failed to generate embedding for search query');
      }
      
      let searchResults = [];
      
      // Perform search based on type
      if (searchType === 'lessons') {
        const { data, error } = await supabase.rpc('search_lessons', {
          query_embedding: embedding,
          similarity_threshold: 0.65,
          match_count: maxResults,
          search_content: true,
          search_summary: true,
          search_prestudy: true
        });
        
        if (error) throw error;
        searchResults = data || [];
      } else {
        const { data, error } = await supabase.rpc('search_exams', {
          query_embedding: embedding,
          similarity_threshold: 0.65,
          match_count: maxResults
        });
        
        if (error) throw error;
        searchResults = data || [];
      }
      
      setResults(searchResults);
    } catch (error) {
      console.error('Search error:', error);
      setError(error.message || 'Failed to perform search');
    } finally {
      setIsSearching(false);
    }
  };

  // Handle selecting a result
  const handleResultClick = (result) => {
    if (onResultSelect) {
      onResultSelect(result);
    }
  };

  return (
    <div className="w-full max-w-3xl">
      <form onSubmit={performSearch} className="mb-4">
        <div className="relative">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            className="w-full px-4 py-2 pl-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
          <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
          
          <button
            type="submit"
            disabled={isSearching || !query.trim()}
            className={`absolute right-2 top-1/2 transform -translate-y-1/2 px-3 py-1 rounded-md text-sm ${
              isSearching || !query.trim() 
                ? 'bg-gray-200 text-gray-500 cursor-not-allowed' 
                : 'bg-blue-500 text-white hover:bg-blue-600'
            }`}
          >
            {isSearching ? <FiLoader className="animate-spin" /> : 'Search'}
          </button>
        </div>
      </form>

      {error && (
        <div className="mb-4 p-3 bg-red-100 text-red-800 rounded-md">
          {error}
        </div>
      )}

      {results.length > 0 ? (
        <div className="space-y-3">
          <h3 className="text-lg font-medium text-gray-700">
            {results.length} {results.length === 1 ? 'result' : 'results'} found
          </h3>
          
          <ul className="divide-y divide-gray-200 border border-gray-200 rounded-lg overflow-hidden">
            {results.map((result) => (
              <li 
                key={result.id} 
                onClick={() => handleResultClick(result)}
                className="p-4 hover:bg-gray-50 cursor-pointer transition-colors"
              >
                <div className="flex items-start">
                  <div className="flex-shrink-0 pt-1">
                    {searchType === 'lessons' ? (
                      <FiFileText className="text-blue-500 text-xl" />
                    ) : (
                      <FiBookOpen className="text-green-500 text-xl" />
                    )}
                  </div>
                  
                  <div className="ml-3 flex-1">
                    <h4 className="font-medium text-gray-900">{result.title || 'Untitled'}</h4>
                    
                    {searchType === 'lessons' && (
                      <p className="mt-1 text-gray-600 text-sm line-clamp-2">
                        {result.summary || result.content?.substring(0, 150) || 'No content available'}
                        {(result.summary || result.content?.length > 150) && '...'}
                      </p>
                    )}
                    
                    <div className="mt-2 flex items-center text-xs text-gray-500">
                      <span>Similarity: {(1 - result.similarity).toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        query.trim() && !isSearching && (
          <div className="text-center py-8 text-gray-500">
            No results found for "{query}"
          </div>
        )
      )}
    </div>
  );
};

export default SemanticSearch; 