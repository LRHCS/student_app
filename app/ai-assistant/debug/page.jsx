'use client';

import { useState, useEffect } from 'react';
import { testIntentAnalysis, INTENT_TYPES } from '../test-intent';
import { FiSearch, FiArrowRight, FiCheck, FiX, FiInfo } from 'react-icons/fi';

export default function IntentDebugger() {
  const [userInput, setUserInput] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [apiStatus, setApiStatus] = useState('unknown'); // 'online', 'offline', 'unknown'
  const [examples, setExamples] = useState([
    "create a new course titled Math 101",
    "delete the topic Basketball in EF Sport",
    "show me all my courses",
    "generate a mind map for topic Physics in Science class",
    "update the title of my History course to Ancient History",
    "list all assignments in Database Management course",
    "create a new lesson called 'Introduction to Vectors' for the topic Math in Physics course",
    "help me"
  ]);

  // Check API status on mount
  useEffect(() => {
    checkApiStatus();
  }, []);

  const checkApiStatus = async () => {
    try {
      const response = await fetch('/api/ai/intent-analyzer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userInput: 'help' })
      });
      
      if (response.ok) {
        setApiStatus('online');
      } else {
        setApiStatus('offline');
      }
    } catch (error) {
      console.error('API status check failed:', error);
      setApiStatus('offline');
    }
  };

  const handleTest = async () => {
    if (!userInput.trim()) return;
    
    setLoading(true);
    try {
      const result = await testIntentAnalysis(userInput);
      setResult(result);
    } catch (error) {
      console.error('Test error:', error);
      setResult({ error: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      handleTest();
    }
  };

  const useExample = (example) => {
    setUserInput(example);
  };

  return (
    <div className="max-w-3xl mx-auto p-6 bg-white rounded-lg shadow-lg my-10">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-indigo-700">Intent Analyzer Debugger</h1>
        <div className={`flex items-center gap-1 px-3 py-1 rounded-full text-sm ${
          apiStatus === 'online' ? 'bg-green-100 text-green-800' :
          apiStatus === 'offline' ? 'bg-red-100 text-red-800' :
          'bg-gray-100 text-gray-800'
        }`}>
          {apiStatus === 'online' ? <FiCheck className="text-green-500" /> :
           apiStatus === 'offline' ? <FiX className="text-red-500" /> :
           <FiInfo className="text-gray-500" />}
          <span>API {apiStatus === 'online' ? 'Online' : apiStatus === 'offline' ? 'Offline' : 'Status Unknown'}</span>
        </div>
      </div>
      
      <div className="mb-6">
        <div className="flex items-center mb-2">
          <input
            type="text"
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Enter a query to analyze..."
            className="flex-1 p-3 border border-gray-300 rounded-l-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            onClick={handleTest}
            disabled={loading || apiStatus === 'offline'}
            className="bg-indigo-600 text-white p-3 rounded-r-lg hover:bg-indigo-700 disabled:bg-indigo-300 flex items-center justify-center"
          >
            {loading ? (
              <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></div>
            ) : (
              <FiArrowRight className="h-5 w-5" />
            )}
          </button>
        </div>
        
        <div className="text-sm text-gray-600 mb-4">
          Try one of these examples:
        </div>
        
        <div className="flex flex-wrap gap-2 mb-4">
          {examples.map((example, index) => (
            <button
              key={index}
              onClick={() => useExample(example)}
              className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-800 px-3 py-1 rounded-full transition-colors"
            >
              {example}
            </button>
          ))}
        </div>
      </div>
      
      {result && (
        <div className="border rounded-lg p-4 bg-gray-50 mb-4">
          <h2 className="text-lg font-medium mb-3 text-indigo-700">Analysis Result:</h2>
          
          {result.error ? (
            <div className="text-red-500 p-4 bg-red-50 rounded-md border border-red-200">
              <div className="font-medium">Error:</div>
              <div>{result.error}</div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <div className="text-sm font-medium text-gray-500">Intent</div>
                  <div className="text-lg font-medium">
                    {result.intent}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-medium text-gray-500">Confidence</div>
                  <div className="text-lg font-medium">
                    {(result.confidence * 100).toFixed(1)}%
                    <div 
                      className="w-full bg-gray-200 rounded-full h-2.5 mt-1 overflow-hidden">
                      <div 
                        className={`h-2.5 rounded-full ${
                          result.confidence > 0.7 ? 'bg-green-500' : 
                          result.confidence > 0.4 ? 'bg-yellow-500' : 'bg-red-500'
                        }`}
                        style={{width: `${result.confidence * 100}%`}}></div>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="mb-4">
                <div className="text-sm font-medium text-gray-500 mb-1">Parameters</div>
                {Object.keys(result.params).length > 0 ? (
                  <div className="bg-white p-3 rounded border border-gray-200 overflow-x-auto">
                    <pre className="text-sm">{JSON.stringify(result.params, null, 2)}</pre>
                  </div>
                ) : (
                  <div className="text-gray-500 italic">No parameters extracted</div>
                )}
              </div>
              
              {result.alternatives && result.alternatives.length > 0 && (
                <div>
                  <div className="text-sm font-medium text-gray-500 mb-1">Alternatives</div>
                  <ul className="space-y-2">
                    {result.alternatives.map((alt, index) => (
                      <li key={index} className="text-sm flex items-center gap-2">
                        <span className="text-xs bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full">
                          {alt.intent}
                        </span>
                        <span className="text-gray-600">
                          {(alt.confidence * 100).toFixed(1)}% confidence
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      )}
      
      <div className="mt-8 p-4 bg-gray-50 rounded-lg border border-gray-200">
        <h2 className="text-lg font-medium mb-3 text-indigo-700">Available Intents:</h2>
        <div className="grid grid-cols-2 gap-2 text-sm">
          {Object.entries(INTENT_TYPES).map(([key, value]) => (
            <div key={key} className="flex items-center gap-2">
              <span className="text-xs bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full">
                {value}
              </span>
            </div>
          ))}
        </div>
      </div>
      
      <div className="mt-6 text-sm text-gray-500 border-t pt-4">
        <p className="mb-2">
          This tool helps debug the intent recognition system used by the AI assistant.
        </p>
        <p>
          Enter any query you'd like to test or select one of the examples above to see
          how the system interprets and extracts information from user requests.
        </p>
      </div>
    </div>
  );
} 