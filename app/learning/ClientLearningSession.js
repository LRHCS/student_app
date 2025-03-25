const fetchTopics = async () => {
  try {
    // Get topics that contain this exam in their exam_list
    const { data: topicsData, error: topicsError } = await supabase
      .from('topics')
      .select(`
        *,
        courses (
          id,
          title
        )
      `)
      .contains('exam_list', [{ id: examId }]);

    if (topicsError) throw topicsError;

    if (topicsData) {
      setTopics(topicsData);
      // If we have topics, fetch their lessons
      const topicIds = topicsData.map(t => t.id);
      await fetchLessons(topicIds);
    }
  } catch (error) {
    console.error('Error fetching topics:', error);
    setError('Failed to load topics');
  }
};

const fetchLessons = async (topicIds) => {
  try {
    const { data: lessonsData, error: lessonsError } = await supabase
      .from('lessons')
      .select('*')
      .in('topic_id', topicIds)
      .order('created_at', { ascending: true });

    if (lessonsError) throw lessonsError;

    if (lessonsData) {
      setLessons(lessonsData);
    }
  } catch (error) {
    console.error('Error fetching lessons:', error);
    setError('Failed to load lessons');
  }
}; 