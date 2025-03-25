const fetchFlashcards = async () => {
  setLoading(true);
  try {
    // Get topics that contain this exam
    const { data: topics, error: topicsError } = await supabase
      .from('topics')
      .select('id')
      .contains('exam_list', [{ id: examId }]);

    if (topicsError) throw topicsError;

    if (!topics || topics.length === 0) {
      setFlashcards([]);
      return;
    }

    // Get exam with flashcards
    const { data: exam, error: examError } = await supabase
      .from('exams')
      .select('flashcards')
      .eq('id', examId)
      .single();

    if (examError) throw examError;

    if (exam?.flashcards?.questions) {
      const now = new Date();
      const cards = exam.flashcards.questions.map(q => ({
        ...q,
        nextReview: q.nextReview ? new Date(q.nextReview) : now
      }));

      setFlashcards(cards);
      setCurrentIndex(0);
    }
  } catch (error) {
    console.error('Error fetching flashcards:', error);
    setError('Failed to load flashcards');
  } finally {
    setLoading(false);
  }
}; 