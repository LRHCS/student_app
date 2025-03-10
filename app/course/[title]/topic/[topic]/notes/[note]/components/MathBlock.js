import React from 'react';
import { BlockMath } from 'react-katex';
import 'katex/dist/katex.min.css';

const MathBlock = ({ expression }) => {
  return (
    <div className="math-renderer p-2 bg-gray-50 rounded-md">
      <BlockMath math={expression} errorColor="#cc0000" />
    </div>
  );
};

export default MathBlock; 