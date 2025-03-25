import React, { useState, useEffect, useRef, memo } from 'react';
import { MathJaxContext, MathJax } from 'better-react-mathjax';
import { MdContentCopy, MdDone, MdClose } from 'react-icons/md';

const mathJaxConfig = {
  tex: {
    inlineMath: [['$', '$']],
    displayMath: [['$$', '$$']]
  },
  startup: {
    typeset: false
  }
};

// Create a memoized MathJax wrapper component
const MathJaxWrapper = memo(({ expression }) => {
  return (
    <MathJaxContext config={mathJaxConfig}>
      <MathJax>{"$$" + expression + "$$"}</MathJax>
    </MathJaxContext>
  );
});

MathJaxWrapper.displayName = 'MathJaxWrapper';

const MathBlock = memo(({ expression, onChange, onClose, canEdit = false }) => {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(null);
  const [localExpression, setLocalExpression] = useState(expression || '');
  const textareaRef = useRef(null);

  // Focus textarea when component mounts
  useEffect(() => {
    if (canEdit && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [canEdit]);

  // Update local state when expression prop changes
  useEffect(() => {
    setLocalExpression(expression || '');
  }, [expression]);

  const handleCopy = () => {
    navigator.clipboard.writeText(expression);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Safety wrapper for rendering math expressions
  const safeRender = () => {
    try {
      return <MathJaxWrapper expression={expression || ''} />;
    } catch (err) {
      return <div className="text-red-500 text-sm">Error rendering LaTeX: {err.message}</div>;
    }
  };

  // For preview mode when editing directly in the component
  const handleChange = (e) => {
    const newValue = e.target.value;
    setLocalExpression(newValue);
    if (onChange) {
      onChange(newValue);
    }
  };

  // Handle keyboard shortcuts
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && e.shiftKey) {
      // Shift+Enter to save and close
      e.preventDefault();
      if (onClose) onClose();
    } else if (e.key === 'Escape') {
      // Escape to cancel and close
      if (onClose) onClose();
    }
  };

  // If this component is being used directly for editing
  if (canEdit && onChange) {
    return (
      <div className="math-block w-full border border-gray-200 rounded-lg overflow-hidden">
        <div className="flex flex-col md:flex-row">
          {/* LaTeX Input */}
          <div className="flex-1 p-4 border-b md:border-b-0 md:border-r border-gray-200 relative">
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-700">LaTeX Expression</label>
              <button 
                onClick={handleCopy} 
                className="p-1 rounded-md hover:bg-gray-100 text-gray-600"
                title="Copy LaTeX"
              >
                {copied ? <MdDone className="text-green-500" /> : <MdContentCopy />}
              </button>
            </div>
            <textarea
              ref={textareaRef}
              value={localExpression}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              className="w-full h-24 p-2 font-mono text-sm border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              placeholder="Enter LaTeX expression... (e.g. \sum_{i=1}^{n} i^2)"
              autoFocus
            />
            {onClose && (
              <button
                className="absolute top-4 right-4 p-1 text-gray-500 hover:text-gray-700 rounded-full hover:bg-gray-200"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
              >
                <MdClose size={16} />
              </button>
            )}
            <div className="mt-2 text-xs text-gray-500">
              Press Shift+Enter to save or Escape to cancel
            </div>
            {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
          </div>
          
          {/* Preview */}
          <div className="flex-1 p-4 bg-gray-50">
            <div className="mb-2 text-sm font-medium text-gray-700">Preview</div>
            <div className="flex items-center justify-center min-h-[100px] rounded-md bg-white p-4 border border-gray-200">
              {localExpression ? (
                <MathJaxWrapper expression={localExpression} />
              ) : (
                <div className="text-gray-400 italic">Preview will appear here</div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // For view-only mode when used in BlockRenderer
  return (
    <div className="math-renderer p-3 bg-gray-50 rounded-md">
      <div className="flex justify-between items-center mb-2">
        <div className="text-xs text-gray-500">LaTeX</div>
        <button 
          onClick={handleCopy} 
          className="p-1 rounded-md hover:bg-gray-100 text-gray-600"
          title="Copy LaTeX"
        >
          {copied ? <MdDone className="text-green-500" /> : <MdContentCopy />}
        </button>
      </div>
      {expression ? (
        <>
          <div className="overflow-auto text-xs text-gray-600 font-mono bg-white p-2 border border-gray-200 rounded mb-2">
            {expression}
          </div>
          <div className="bg-white p-3 border border-gray-200 rounded flex items-center justify-center">
            {safeRender()}
          </div>
        </>
      ) : (
        <div className="text-gray-400 italic">No expression provided</div>
      )}
    </div>
  );
});

MathBlock.displayName = 'MathBlock';

export default MathBlock; 