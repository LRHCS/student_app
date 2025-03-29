import { Suspense } from 'react';
import PracticeLearning from '../components/PracticeLearning';

export default function PracticeLearningPage({ searchParams }) {
  const { exam_id, mode } = searchParams;

  return (
    <Suspense fallback={<div>Loading...</div>}>
      <PracticeLearning examId={exam_id} mode={mode} />
    </Suspense>
  );
} 