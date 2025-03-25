const fetchQuestions = async () => {
  setLoading(true);
  try {
    // Get topics that contain this exam
    const { data: topics, error: topicsError } = await supabase
      .from('topics')
      .select('id')
      .contains('exam_list', [{ id: examId }]);

    if (topicsError) throw topicsError;

    if (!topics || topics.length === 0) {
      setQuestions([]);
      return;
    }

    // Get lessons for these topics
    const { data: lessons, error: lessonsError } = await supabase
      .from('lessons')
      .select('title, practice_question')
      .in('topic_id', topics.map(t => t.id))
      .not('practice_question', 'is', null);

    if (lessonsError) throw lessonsError;

    if (lessons) {
      const now = new Date();
      const allQuestions = lessons.reduce((acc, lesson) => {
        if (lesson.practice_question?.questions) {
          return [...acc, ...lesson.practice_question.questions.map(q => ({
            ...q,
            lessonTitle: lesson.title,
            nextReview: q.nextReview ? new Date(q.nextReview) : now
          }))];
        }
        return acc;
      }, []);

      setQuestions(allQuestions);
      setCurrentIndex(0);
    }
  } catch (error) {
    console.error('Error fetching practice questions:', error);
    setError('Failed to load questions');
  } finally {
    setLoading(false);
  }
}; 