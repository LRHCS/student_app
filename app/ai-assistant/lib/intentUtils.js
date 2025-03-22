/**
 * Intent recognition utilities for AI assistant
 * This module analyzes user input to determine their intent
 */

/**
 * Intent types for the AI assistant
 */
export const INTENT_TYPES = {
  // CRUD operations
  CREATE_COURSE: 'create_course',
  READ_COURSE: 'read_course',
  UPDATE_COURSE: 'update_course',
  DELETE_COURSE: 'delete_course',
  LIST_COURSES: 'list_courses',

  CREATE_TOPIC: 'create_topic',
  READ_TOPIC: 'read_topic',
  UPDATE_TOPIC: 'update_topic',
  DELETE_TOPIC: 'delete_topic',
  LIST_TOPICS: 'list_topics',

  CREATE_LESSON: 'create_lesson',
  READ_LESSON: 'read_lesson',
  UPDATE_LESSON: 'update_lesson',
  DELETE_LESSON: 'delete_lesson',
  LIST_LESSONS: 'list_lessons',

  CREATE_ASSIGNMENT: 'create_assignment',
  READ_ASSIGNMENT: 'read_assignment',
  UPDATE_ASSIGNMENT: 'update_assignment',
  DELETE_ASSIGNMENT: 'delete_assignment',
  LIST_ASSIGNMENTS: 'list_assignments',

  CREATE_EXAM: 'create_exam',
  READ_EXAM: 'read_exam',
  UPDATE_EXAM: 'update_exam',
  DELETE_EXAM: 'delete_exam',
  LIST_EXAMS: 'list_exams',

  // AI generation
  GENERATE_MINDMAP: 'generate_mindmap',
  GENERATE_PRESTUDY: 'generate_prestudy',
  GENERATE_QUESTIONS: 'generate_questions',
  GENERATE_PRACTICE_EXAM: 'generate_practice_exam',
  GENERATE_SUMMARY: 'generate_summary',

  // General
  GREETING: 'greeting',
  HELP: 'help',
  UNKNOWN: 'unknown',
};

// Intent recognition patterns
const intentPatterns = [
  // Course-related intents
  {
    intent: INTENT_TYPES.CREATE_COURSE,
    patterns: [
      /create (?:a )?(?:new )?course/i,
      /add (?:a )?(?:new )?course/i,
      /make (?:a )?(?:new )?course/i,
      /start (?:a )?(?:new )?course/i,
    ],
    extractorFn: (text) => {
      const titleMatch = text.match(/(?:called|named|titled|with name|with title) ["']?([^"']+)["']?/i);
      return {
        title: titleMatch ? titleMatch[1].trim() : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.READ_COURSE,
    patterns: [
      /show (?:me )?(?:the )?course/i,
      /view (?:the )?course/i,
      /display (?:the )?course/i,
      /get (?:the )?course/i,
      /find (?:the )?course/i,
    ],
    extractorFn: (text) => {
      const idMatch = text.match(/(?:with id|id) ["']?([a-f0-9-]+)["']?/i);
      const titleMatch = text.match(/(?:called|named|titled) ["']?([^"']+)["']?/i);
      return {
        id: idMatch ? idMatch[1].trim() : null,
        title: titleMatch ? titleMatch[1].trim() : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.UPDATE_COURSE,
    patterns: [
      /update (?:the )?course/i,
      /edit (?:the )?course/i,
      /change (?:the )?course/i,
      /modify (?:the )?course/i,
      /rename (?:the )?course/i,
    ],
    extractorFn: (text) => {
      const idMatch = text.match(/(?:with id|id) ["']?([a-f0-9-]+)["']?/i);
      const titleMatch = text.match(/(?:to|with) (?:name|title) ["']?([^"']+)["']?/i);
      const orderMatch = text.match(/(?:with )?order (\d+)/i);
      
      return {
        id: idMatch ? idMatch[1].trim() : null,
        title: titleMatch ? titleMatch[1].trim() : null,
        order: orderMatch ? parseInt(orderMatch[1], 10) : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.DELETE_COURSE,
    patterns: [
      /delete (?:the )?course/i,
      /remove (?:the )?course/i,
      /drop (?:the )?course/i,
      /destroy (?:the )?course/i,
    ],
    extractorFn: (text) => {
      const idMatch = text.match(/(?:with id|id) ["']?([a-f0-9-]+)["']?/i);
      const titleMatch = text.match(/(?:called|named|titled) ["']?([^"']+)["']?/i);
      return {
        id: idMatch ? idMatch[1].trim() : null,
        title: titleMatch ? titleMatch[1].trim() : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.LIST_COURSES,
    patterns: [
      /list (?:all )?(?:my )?courses/i,
      /show (?:all )?(?:my )?courses/i,
      /display (?:all )?(?:my )?courses/i,
      /get (?:all )?(?:my )?courses/i,
    ],
    extractorFn: () => ({})
  },

  // Topic-related intents
  {
    intent: INTENT_TYPES.CREATE_TOPIC,
    patterns: [
      /create (?:a )?(?:new )?topic/i,
      /add (?:a )?(?:new )?topic/i,
      /make (?:a )?(?:new )?topic/i,
      /start (?:a )?(?:new )?topic/i,
    ],
    extractorFn: (text) => {
      const titleMatch = text.match(/(?:called|named|titled|with name|with title) ["']?([^"']+)["']?/i);
      const courseIdMatch = text.match(/(?:for|in) course (?:with )?(?:id )?["']?([a-f0-9-]+)["']?/i);
      const courseTitleMatch = text.match(/(?:for|in) course (?:called|named|titled) ["']?([^"']+)["']?/i);
      
      return {
        title: titleMatch ? titleMatch[1].trim() : null,
        courseId: courseIdMatch ? courseIdMatch[1].trim() : null,
        courseTitle: courseTitleMatch ? courseTitleMatch[1].trim() : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.READ_TOPIC,
    patterns: [
      /show (?:me )?(?:the )?topic/i,
      /view (?:the )?topic/i,
      /display (?:the )?topic/i,
      /get (?:the )?topic/i,
      /find (?:the )?topic/i,
    ],
    extractorFn: (text) => {
      const idMatch = text.match(/(?:with id|id) ["']?([a-f0-9-]+)["']?/i);
      const titleMatch = text.match(/(?:called|named|titled) ["']?([^"']+)["']?/i);
      const courseIdMatch = text.match(/(?:for|in) course (?:with )?(?:id )?["']?([a-f0-9-]+)["']?/i);
      const courseTitleMatch = text.match(/(?:for|in) course (?:called|named|titled) ["']?([^"']+)["']?/i);
      
      return {
        id: idMatch ? idMatch[1].trim() : null,
        title: titleMatch ? titleMatch[1].trim() : null,
        courseId: courseIdMatch ? courseIdMatch[1].trim() : null,
        courseTitle: courseTitleMatch ? courseTitleMatch[1].trim() : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.UPDATE_TOPIC,
    patterns: [
      /update (?:the )?topic/i,
      /edit (?:the )?topic/i,
      /change (?:the )?topic/i,
      /modify (?:the )?topic/i,
      /rename (?:the )?topic/i,
    ],
    extractorFn: (text) => {
      const idMatch = text.match(/(?:with id|id) ["']?([a-f0-9-]+)["']?/i);
      const titleMatch = text.match(/(?:to|with) (?:name|title) ["']?([^"']+)["']?/i);
      const courseIdMatch = text.match(/(?:to|with) course (?:id )?["']?([a-f0-9-]+)["']?/i);
      
      return {
        id: idMatch ? idMatch[1].trim() : null,
        title: titleMatch ? titleMatch[1].trim() : null,
        courseId: courseIdMatch ? courseIdMatch[1].trim() : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.DELETE_TOPIC,
    patterns: [
      /delete (?:the )?topic/i,
      /remove (?:the )?topic/i,
      /drop (?:the )?topic/i,
      /destroy (?:the )?topic/i,
    ],
    extractorFn: (text) => {
      const idMatch = text.match(/(?:with id|id) ["']?([a-f0-9-]+)["']?/i);
      const titleMatch = text.match(/(?:called|named|titled) ["']?([^"']+)["']?/i);
      return {
        id: idMatch ? idMatch[1].trim() : null,
        title: titleMatch ? titleMatch[1].trim() : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.LIST_TOPICS,
    patterns: [
      /list (?:all )?(?:my )?topics/i,
      /show (?:all )?(?:my )?topics/i,
      /display (?:all )?(?:my )?topics/i,
      /get (?:all )?(?:my )?topics/i,
    ],
    extractorFn: (text) => {
      const courseIdMatch = text.match(/(?:for|in) course (?:with )?(?:id )?["']?([a-f0-9-]+)["']?/i);
      const courseTitleMatch = text.match(/(?:for|in) course (?:called|named|titled) ["']?([^"']+)["']?/i);
      
      return {
        courseId: courseIdMatch ? courseIdMatch[1].trim() : null,
        courseTitle: courseTitleMatch ? courseTitleMatch[1].trim() : null,
      };
    }
  },

  // Lesson-related intents
  {
    intent: INTENT_TYPES.CREATE_LESSON,
    patterns: [
      /create (?:a )?(?:new )?lesson/i,
      /add (?:a )?(?:new )?lesson/i,
      /make (?:a )?(?:new )?lesson/i,
      /start (?:a )?(?:new )?lesson/i,
    ],
    extractorFn: (text) => {
      const titleMatch = text.match(/(?:called|named|titled|with name|with title) ["']?([^"']+)["']?/i);
      const topicIdMatch = text.match(/(?:for|in) topic (?:with )?(?:id )?["']?([a-f0-9-]+)["']?/i);
      const topicTitleMatch = text.match(/(?:for|in) topic (?:called|named|titled) ["']?([^"']+)["']?/i);
      const contentMatch = text.match(/(?:with )?content ["']?([^"']+)["']?/i);
      
      return {
        title: titleMatch ? titleMatch[1].trim() : null,
        topicId: topicIdMatch ? topicIdMatch[1].trim() : null,
        topicTitle: topicTitleMatch ? topicTitleMatch[1].trim() : null,
        content: contentMatch ? contentMatch[1].trim() : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.READ_LESSON,
    patterns: [
      /show (?:me )?(?:the )?lesson/i,
      /view (?:the )?lesson/i,
      /display (?:the )?lesson/i,
      /get (?:the )?lesson/i,
      /find (?:the )?lesson/i,
    ],
    extractorFn: (text) => {
      const idMatch = text.match(/(?:with id|id) ["']?([a-f0-9-]+)["']?/i);
      const titleMatch = text.match(/(?:called|named|titled) ["']?([^"']+)["']?/i);
      const topicIdMatch = text.match(/(?:for|in) topic (?:with )?(?:id )?["']?([a-f0-9-]+)["']?/i);
      const topicTitleMatch = text.match(/(?:for|in) topic (?:called|named|titled) ["']?([^"']+)["']?/i);
      
      return {
        id: idMatch ? idMatch[1].trim() : null,
        title: titleMatch ? titleMatch[1].trim() : null,
        topicId: topicIdMatch ? topicIdMatch[1].trim() : null,
        topicTitle: topicTitleMatch ? topicTitleMatch[1].trim() : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.UPDATE_LESSON,
    patterns: [
      /update (?:the )?lesson/i,
      /edit (?:the )?lesson/i,
      /change (?:the )?lesson/i,
      /modify (?:the )?lesson/i,
      /rename (?:the )?lesson/i,
    ],
    extractorFn: (text) => {
      const idMatch = text.match(/(?:with id|id) ["']?([a-f0-9-]+)["']?/i);
      const titleMatch = text.match(/(?:with|to) (?:name|title) ["']?([^"']+)["']?/i);
      const contentMatch = text.match(/(?:with|to) content ["']?([^"']+)["']?/i);
      const topicIdMatch = text.match(/(?:with|to) topic (?:id )?["']?([a-f0-9-]+)["']?/i);
      const statusMatch = text.match(/(?:with|to) status (\d+)/i);
      
      return {
        id: idMatch ? idMatch[1].trim() : null,
        title: titleMatch ? titleMatch[1].trim() : null,
        content: contentMatch ? contentMatch[1].trim() : null,
        topicId: topicIdMatch ? topicIdMatch[1].trim() : null,
        status: statusMatch ? parseInt(statusMatch[1], 10) : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.DELETE_LESSON,
    patterns: [
      /delete (?:the )?lesson/i,
      /remove (?:the )?lesson/i,
      /drop (?:the )?lesson/i,
      /destroy (?:the )?lesson/i,
    ],
    extractorFn: (text) => {
      const idMatch = text.match(/(?:with id|id) ["']?([a-f0-9-]+)["']?/i);
      const titleMatch = text.match(/(?:called|named|titled) ["']?([^"']+)["']?/i);
      return {
        id: idMatch ? idMatch[1].trim() : null,
        title: titleMatch ? titleMatch[1].trim() : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.LIST_LESSONS,
    patterns: [
      /list (?:all )?(?:my )?lessons/i,
      /show (?:all )?(?:my )?lessons/i,
      /display (?:all )?(?:my )?lessons/i,
      /get (?:all )?(?:my )?lessons/i,
    ],
    extractorFn: (text) => {
      const topicIdMatch = text.match(/(?:for|in) topic (?:with )?(?:id )?["']?([a-f0-9-]+)["']?/i);
      const topicTitleMatch = text.match(/(?:for|in) topic (?:called|named|titled) ["']?([^"']+)["']?/i);
      
      return {
        topicId: topicIdMatch ? topicIdMatch[1].trim() : null,
        topicTitle: topicTitleMatch ? topicTitleMatch[1].trim() : null,
      };
    }
  },

  // Assignment-related intents
  {
    intent: INTENT_TYPES.CREATE_ASSIGNMENT,
    patterns: [
      /create (?:a )?(?:new )?assignment/i,
      /add (?:a )?(?:new )?assignment/i,
      /make (?:a )?(?:new )?assignment/i,
      /start (?:a )?(?:new )?assignment/i,
    ],
    extractorFn: (text) => {
      const titleMatch = text.match(/(?:called|named|titled|with name|with title) ["']?([^"']+)["']?/i);
      const topicIdMatch = text.match(/(?:for|in) topic (?:with )?(?:id )?["']?([a-f0-9-]+)["']?/i);
      const topicTitleMatch = text.match(/(?:for|in) topic (?:called|named|titled) ["']?([^"']+)["']?/i);
      const dateMatch = text.match(/(?:on|for|due) (?:date )?(\d{4}-\d{2}-\d{2}|\d{2}[\/.-]\d{2}[\/.-]\d{4}|\d{2}[\/.-]\d{2}[\/.-]\d{2})/i);
      
      return {
        title: titleMatch ? titleMatch[1].trim() : null,
        topicId: topicIdMatch ? topicIdMatch[1].trim() : null,
        topicTitle: topicTitleMatch ? topicTitleMatch[1].trim() : null,
        date: dateMatch ? dateMatch[1].trim() : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.READ_ASSIGNMENT,
    patterns: [
      /show (?:me )?(?:the )?assignment/i,
      /view (?:the )?assignment/i,
      /display (?:the )?assignment/i,
      /get (?:the )?assignment/i,
      /find (?:the )?assignment/i,
    ],
    extractorFn: (text) => {
      const idMatch = text.match(/(?:with id|id) ["']?([a-f0-9-]+)["']?/i);
      const titleMatch = text.match(/(?:called|named|titled) ["']?([^"']+)["']?/i);
      
      return {
        id: idMatch ? idMatch[1].trim() : null,
        title: titleMatch ? titleMatch[1].trim() : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.UPDATE_ASSIGNMENT,
    patterns: [
      /update (?:the )?assignment/i,
      /edit (?:the )?assignment/i,
      /change (?:the )?assignment/i,
      /modify (?:the )?assignment/i,
      /rename (?:the )?assignment/i,
    ],
    extractorFn: (text) => {
      const idMatch = text.match(/(?:with id|id) ["']?([a-f0-9-]+)["']?/i);
      const titleMatch = text.match(/(?:with|to) (?:name|title) ["']?([^"']+)["']?/i);
      const dateMatch = text.match(/(?:with|to) (?:date )?(\d{4}-\d{2}-\d{2}|\d{2}[\/.-]\d{2}[\/.-]\d{4}|\d{2}[\/.-]\d{2}[\/.-]\d{2})/i);
      const statusMatch = text.match(/(?:with|to) status (\d+)/i);
      
      return {
        id: idMatch ? idMatch[1].trim() : null,
        title: titleMatch ? titleMatch[1].trim() : null,
        date: dateMatch ? dateMatch[1].trim() : null,
        status: statusMatch ? parseInt(statusMatch[1], 10) : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.DELETE_ASSIGNMENT,
    patterns: [
      /delete (?:the )?assignment/i,
      /remove (?:the )?assignment/i,
      /drop (?:the )?assignment/i,
      /destroy (?:the )?assignment/i,
    ],
    extractorFn: (text) => {
      const idMatch = text.match(/(?:with id|id) ["']?([a-f0-9-]+)["']?/i);
      const titleMatch = text.match(/(?:called|named|titled) ["']?([^"']+)["']?/i);
      return {
        id: idMatch ? idMatch[1].trim() : null,
        title: titleMatch ? titleMatch[1].trim() : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.LIST_ASSIGNMENTS,
    patterns: [
      /list (?:all )?(?:my )?assignments/i,
      /show (?:all )?(?:my )?assignments/i,
      /display (?:all )?(?:my )?assignments/i,
      /get (?:all )?(?:my )?assignments/i,
    ],
    extractorFn: (text) => {
      const topicIdMatch = text.match(/(?:for|in) topic (?:with )?(?:id )?["']?([a-f0-9-]+)["']?/i);
      const topicTitleMatch = text.match(/(?:for|in) topic (?:called|named|titled) ["']?([^"']+)["']?/i);
      
      return {
        topicId: topicIdMatch ? topicIdMatch[1].trim() : null,
        topicTitle: topicTitleMatch ? topicTitleMatch[1].trim() : null,
      };
    }
  },

  // Exam-related intents
  {
    intent: INTENT_TYPES.CREATE_EXAM,
    patterns: [
      /create (?:a )?(?:new )?exam/i,
      /add (?:a )?(?:new )?exam/i,
      /make (?:a )?(?:new )?exam/i,
      /start (?:a )?(?:new )?exam/i,
    ],
    extractorFn: (text) => {
      const titleMatch = text.match(/(?:called|named|titled|with name|with title) ["']?([^"']+)["']?/i);
      const dateMatch = text.match(/(?:on|for|due) (?:date )?(\d{4}-\d{2}-\d{2}|\d{2}[\/.-]\d{2}[\/.-]\d{4}|\d{2}[\/.-]\d{2}[\/.-]\d{2})/i);
      
      return {
        title: titleMatch ? titleMatch[1].trim() : null,
        date: dateMatch ? dateMatch[1].trim() : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.READ_EXAM,
    patterns: [
      /show (?:me )?(?:the )?exam/i,
      /view (?:the )?exam/i,
      /display (?:the )?exam/i,
      /get (?:the )?exam/i,
      /find (?:the )?exam/i,
    ],
    extractorFn: (text) => {
      const idMatch = text.match(/(?:with id|id) ["']?([a-f0-9-]+)["']?/i);
      const titleMatch = text.match(/(?:called|named|titled) ["']?([^"']+)["']?/i);
      
      return {
        id: idMatch ? idMatch[1].trim() : null,
        title: titleMatch ? titleMatch[1].trim() : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.UPDATE_EXAM,
    patterns: [
      /update (?:the )?exam/i,
      /edit (?:the )?exam/i,
      /change (?:the )?exam/i,
      /modify (?:the )?exam/i,
      /rename (?:the )?exam/i,
    ],
    extractorFn: (text) => {
      const idMatch = text.match(/(?:with id|id) ["']?([a-f0-9-]+)["']?/i);
      const titleMatch = text.match(/(?:with|to) (?:name|title) ["']?([^"']+)["']?/i);
      const dateMatch = text.match(/(?:with|to) (?:date )?(\d{4}-\d{2}-\d{2}|\d{2}[\/.-]\d{2}[\/.-]\d{4}|\d{2}[\/.-]\d{2}[\/.-]\d{2})/i);
      const statusMatch = text.match(/(?:with|to) status (\d+)/i);
      
      return {
        id: idMatch ? idMatch[1].trim() : null,
        title: titleMatch ? titleMatch[1].trim() : null,
        date: dateMatch ? dateMatch[1].trim() : null,
        status: statusMatch ? parseInt(statusMatch[1], 10) : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.DELETE_EXAM,
    patterns: [
      /delete (?:the )?exam/i,
      /remove (?:the )?exam/i,
      /drop (?:the )?exam/i,
      /destroy (?:the )?exam/i,
    ],
    extractorFn: (text) => {
      const idMatch = text.match(/(?:with id|id) ["']?([a-f0-9-]+)["']?/i);
      const titleMatch = text.match(/(?:called|named|titled) ["']?([^"']+)["']?/i);
      return {
        id: idMatch ? idMatch[1].trim() : null,
        title: titleMatch ? titleMatch[1].trim() : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.LIST_EXAMS,
    patterns: [
      /list (?:all )?(?:my )?exams/i,
      /show (?:all )?(?:my )?exams/i,
      /display (?:all )?(?:my )?exams/i,
      /get (?:all )?(?:my )?exams/i,
    ],
    extractorFn: () => ({})
  },

  // AI Generation intents
  {
    intent: INTENT_TYPES.GENERATE_MINDMAP,
    patterns: [
      /generate (?:a )?mind ?map/i,
      /create (?:a )?mind ?map/i,
      /make (?:a )?mind ?map/i,
      /build (?:a )?mind ?map/i,
    ],
    extractorFn: (text) => {
      const lessonIdMatch = text.match(/(?:for|from) lesson (?:with )?(?:id )?["']?([a-f0-9-]+)["']?/i);
      const lessonTitleMatch = text.match(/(?:for|from) lesson (?:called|named|titled) ["']?([^"']+)["']?/i);
      
      return {
        lessonId: lessonIdMatch ? lessonIdMatch[1].trim() : null,
        lessonTitle: lessonTitleMatch ? lessonTitleMatch[1].trim() : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.GENERATE_PRESTUDY,
    patterns: [
      /generate (?:a )?pre-?study/i,
      /create (?:a )?pre-?study/i,
      /make (?:a )?pre-?study/i,
      /build (?:a )?pre-?study/i,
    ],
    extractorFn: (text) => {
      const lessonIdMatch = text.match(/(?:for|from) lesson (?:with )?(?:id )?["']?([a-f0-9-]+)["']?/i);
      const lessonTitleMatch = text.match(/(?:for|from) lesson (?:called|named|titled) ["']?([^"']+)["']?/i);
      const topicMatch = text.match(/(?:for|about) topic ["']?([^"']+)["']?/i);
      const courseMatch = text.match(/(?:for|in) course ["']?([^"']+)["']?/i);
      
      return {
        lessonId: lessonIdMatch ? lessonIdMatch[1].trim() : null,
        lessonTitle: lessonTitleMatch ? lessonTitleMatch[1].trim() : null,
        topic: topicMatch ? topicMatch[1].trim() : null,
        course: courseMatch ? courseMatch[1].trim() : null,
      };
    }
  },
  {
    intent: INTENT_TYPES.GENERATE_QUESTIONS,
    patterns: [
      /generate (?:practice )?questions/i,
      /create (?:practice )?questions/i,
      /make (?:practice )?questions/i,
      /build (?:practice )?questions/i,
    ],
    extractorFn: (text) => {
      const lessonIdMatch = text.match(/(?:for|from) lesson (?:with )?(?:id )?["']?([a-f0-9-]+)["']?/i);
      const lessonTitleMatch = text.match(/(?:for|from) lesson (?:called|named|titled) ["']?([^"']+)["']?/i);
      const countMatch = text.match(/(\d+) questions/i);
      
      return {
        lessonId: lessonIdMatch ? lessonIdMatch[1].trim() : null,
        lessonTitle: lessonTitleMatch ? lessonTitleMatch[1].trim() : null,
        count: countMatch ? parseInt(countMatch[1], 10) : 5,
      };
    }
  },
  {
    intent: INTENT_TYPES.GENERATE_PRACTICE_EXAM,
    patterns: [
      /generate (?:a )?practice exam/i,
      /create (?:a )?practice exam/i,
      /make (?:a )?practice exam/i,
      /build (?:a )?practice exam/i,
    ],
    extractorFn: (text) => {
      const examIdMatch = text.match(/(?:for|from) exam (?:with )?(?:id )?["']?([a-f0-9-]+)["']?/i);
      const examTitleMatch = text.match(/(?:for|from) exam (?:called|named|titled) ["']?([^"']+)["']?/i);
      const countMatch = text.match(/(\d+) questions/i);
      
      return {
        examId: examIdMatch ? examIdMatch[1].trim() : null,
        examTitle: examTitleMatch ? examTitleMatch[1].trim() : null,
        count: countMatch ? parseInt(countMatch[1], 10) : 10,
      };
    }
  },
  {
    intent: INTENT_TYPES.GENERATE_SUMMARY,
    patterns: [
      /generate (?:a )?(?:note )?summary/i,
      /create (?:a )?(?:note )?summary/i,
      /make (?:a )?(?:note )?summary/i,
      /summarize/i,
      /summarize (?:my )?notes/i,
      /summarize (?:the )?lesson/i,
    ],
    extractorFn: (text) => {
      const lessonIdMatch = text.match(/(?:for|from) lesson (?:with )?(?:id )?["']?([a-f0-9-]+)["']?/i);
      const lessonTitleMatch = text.match(/(?:for|from) lesson (?:called|named|titled) ["']?([^"']+)["']?/i);
      
      return {
        lessonId: lessonIdMatch ? lessonIdMatch[1].trim() : null,
        lessonTitle: lessonTitleMatch ? lessonTitleMatch[1].trim() : null,
      };
    }
  },

  // General intents
  {
    intent: INTENT_TYPES.GREETING,
    patterns: [
      /^hi$/i,
      /^hello$/i,
      /^hey$/i,
      /^hi there$/i,
      /^hello there$/i,
      /^what's up$/i,
      /^howdy$/i,
      /^greetings$/i,
    ],
    extractorFn: () => ({})
  },
  {
    intent: INTENT_TYPES.HELP,
    patterns: [
      /help/i,
      /what can you do/i,
      /how do you work/i,
      /how to use/i,
      /show commands/i,
      /list commands/i,
      /available commands/i,
      /available functions/i,
      /functions/i,
      /commands/i,
    ],
    extractorFn: () => ({})
  },
];

// Additional keyword associations for intent recognition
const intentKeywords = {
  [INTENT_TYPES.CREATE_COURSE]: [
    'new course', 'start course', 'begin course', 'create course', 'add course', 
    'make course', 'want course', 'need course', 'would like course', 'course creation'
  ],
  [INTENT_TYPES.READ_COURSE]: [
    'view course', 'see course', 'show course', 'get course', 'find course', 
    'look at course', 'display course', 'open course', 'course details', 'course info'
  ],
  [INTENT_TYPES.UPDATE_COURSE]: [
    'update course', 'change course', 'edit course', 'modify course', 'rename course', 
    'alter course', 'revise course', 'adjust course'
  ],
  [INTENT_TYPES.DELETE_COURSE]: [
    'delete course', 'remove course', 'drop course', 'eliminate course', 
    'get rid of course', 'trash course', 'erase course'
  ],
  [INTENT_TYPES.LIST_COURSES]: [
    'list courses', 'all courses', 'show courses', 'see courses', 'view courses', 
    'display courses', 'my courses', 'available courses', 'existing courses', 
    'what courses', 'which courses'
  ],
  
  // Similar keyword sets for other intent types...
  
  [INTENT_TYPES.GENERATE_MINDMAP]: [
    'mind map', 'mindmap', 'concept map', 'visual map', 'diagram', 
    'visualize', 'mapping', 'brain map', 'thought map'
  ],
  [INTENT_TYPES.GENERATE_PRESTUDY]: [
    'prestudy', 'pre-study', 'study prep', 'preparation', 'prepare for', 
    'before class', 'preview', 'pre-reading', 'preliminary'
  ],
  [INTENT_TYPES.GENERATE_QUESTIONS]: [
    'questions', 'practice questions', 'test questions', 'quiz questions', 
    'review questions', 'sample questions', 'exercise', 'quiz me'
  ],
  [INTENT_TYPES.GENERATE_PRACTICE_EXAM]: [
    'practice exam', 'mock exam', 'sample exam', 'practice test', 'mock test', 
    'trial exam', 'exam prep', 'test simulation', 'prepare for exam'
  ],
  [INTENT_TYPES.GENERATE_SUMMARY]: [
    'summary', 'summarize', 'overview', 'brief', 'sum up', 'recap', 
    'outline', 'digest', 'key points', 'main ideas', 'tldr'
  ],
  
  [INTENT_TYPES.GREETING]: [
    'hi', 'hello', 'hey', 'greetings', "what's up", 'sup', 'howdy', 'yo'
  ],
  [INTENT_TYPES.HELP]: [
    'help', 'assist', 'support', 'guide', 'how to', 'instructions', 
    'commands', 'usage', 'what can you do', 'capabilities'
  ]
};

// Entity extraction functions
const extractors = {
  courseTitle: (text) => {
    // Various patterns to extract course titles
    const patterns = [
      // Match course title in expressions like "in Chemistry" or "for Physics"
      /\b(?:in|for|to|from|at|of|called|named|titled)\s+["']?([A-Za-z0-9\s]+?)(?:["']|\s+(?:which|that|where|called|named|titled|course|topic|lesson|assignment|exam|with|and|,|\.|$))/i,
      /(?:course\s+)["']?([^"']+?)["']?(?:\s|$)/i,
      /["']([^"']+?)["'](?:\s+course)/i,
      // Simple course name at the beginning of a sentence
      /^["']?([A-Za-z0-9\s]+?)["']?(?:\s+course)/i
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match && match[1] && match[1].trim().length > 0) {
        // Clean up the course title
        return match[1].trim().replace(/\s+/g, ' ');
      }
    }
    
    return null;
  },
  
  courseId: (text) => {
    const patterns = [
      /(?:with id|id|#|number) ["']?([a-f0-9-]+)["']?/i,
      /course\s+(?:id|#)\s*["']?([a-f0-9-]+)["']?/i
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) return match[1].trim();
    }
    
    return null;
  },
  
  topicTitle: (text) => {
    const patterns = [
      // Match "topic name X" or "topic called X" or "topic X"
      /(?:topic\s+(?:called|named|titled|is|as|labeled))\s+["']?([^"']+?)["']?(?:\s|$)/i,
      // Match "X topic"
      /["']?([^"']+?)["']?(?:\s+topic)/i,
      // Match "which/that names/is named/called X"
      /(?:which|that)\s+(?:names|is\s+named|is\s+called|is\s+titled)\s+["']?([^"']+?)["']?(?:\s|$)/i,
      // Match "named/called X" at the end of the sentence
      /(?:named|called|titled)\s+["']?([^"']+?)["']?(?:\s|$)/i,
      // Direct object match for "create X" where X is likely the topic name
      /create\s+(?:a\s+|an\s+)?(?:new\s+)?topic\s+(?:called\s+|named\s+|titled\s+|is\s+|as\s+)?["']?([^"']+?)["']?(?:\s|$)/i
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match && match[1] && match[1].trim().length > 0) {
        return match[1].trim().replace(/\s+/g, ' ');
      }
    }
    
    // If we can't find a topic name with the specific patterns, try to extract a name that appears after specific keywords
    const secondaryPatterns = [
      // Match the last phrase in a "create topic" sentence that could be the topic name
      /create\s+(?:a\s+|an\s+)?(?:new\s+)?topic.*?(?:called|named|titled)\s+["']?([^"']+?)["']?(?:\s|$)/i,
      // Match final noun phrase in a create topic sentence
      /create\s+(?:a\s+|an\s+)?(?:new\s+)?topic.*?in.*?\s+["']?([^"']+?)["']?(?:\s|$)/i
    ];
    
    for (const pattern of secondaryPatterns) {
      const match = text.match(pattern);
      if (match && match[1] && match[1].trim().length > 0) {
        return match[1].trim().replace(/\s+/g, ' ');
      }
    }
    
    return null;
  },
  
  topicId: (text) => {
    const patterns = [
      /topic\s+(?:with\s+)?(?:id|#)\s*["']?([a-f0-9-]+)["']?/i,
      /(?:with id|id|#|number) ["']?([a-f0-9-]+)["']?(?:\s+topic)/i
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) return match[1].trim();
    }
    
    return null;
  },
  
  lessonTitle: (text) => {
    const patterns = [
      /(?:lesson\s+(?:called|named|titled)) ["']?([^"']+)["']?/i,
      /(?:called|named|titled|with name|with title) ["']?([^"']+)["']?(?:\s+lesson)/i,
      /(?:for|about|on|regarding) ["']?([^"']+)["']?(?:\s+lesson)/i,
      /(?:lesson\s+)["']?([^"']+)["']?/i,
      /["']([^"']+)["'](?:\s+lesson)/i
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) return match[1].trim();
    }
    
    return null;
  },
  
  lessonId: (text) => {
    const patterns = [
      /lesson\s+(?:with\s+)?(?:id|#)\s*["']?([a-f0-9-]+)["']?/i,
      /(?:with id|id|#|number) ["']?([a-f0-9-]+)["']?(?:\s+lesson)/i
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) return match[1].trim();
    }
    
    return null;
  },
  
  examTitle: (text) => {
    const patterns = [
      /(?:exam\s+(?:called|named|titled)) ["']?([^"']+)["']?/i,
      /(?:called|named|titled|with name|with title) ["']?([^"']+)["']?(?:\s+exam)/i,
      /(?:for|about|on|regarding) ["']?([^"']+)["']?(?:\s+exam)/i,
      /(?:exam\s+)["']?([^"']+)["']?/i,
      /["']([^"']+)["'](?:\s+exam)/i
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) return match[1].trim();
    }
    
    return null;
  },
  
  examId: (text) => {
    const patterns = [
      /exam\s+(?:with\s+)?(?:id|#)\s*["']?([a-f0-9-]+)["']?/i,
      /(?:with id|id|#|number) ["']?([a-f0-9-]+)["']?(?:\s+exam)/i
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) return match[1].trim();
    }
    
    return null;
  },
  
  assignmentTitle: (text) => {
    const patterns = [
      /(?:assignment\s+(?:called|named|titled)) ["']?([^"']+)["']?/i,
      /(?:called|named|titled|with name|with title) ["']?([^"']+)["']?(?:\s+assignment)/i,
      /(?:for|about|on|regarding) ["']?([^"']+)["']?(?:\s+assignment)/i,
      /(?:assignment\s+)["']?([^"']+)["']?/i,
      /["']([^"']+)["'](?:\s+assignment)/i
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) return match[1].trim();
    }
    
    return null;
  },
  
  assignmentId: (text) => {
    const patterns = [
      /assignment\s+(?:with\s+)?(?:id|#)\s*["']?([a-f0-9-]+)["']?/i,
      /(?:with id|id|#|number) ["']?([a-f0-9-]+)["']?(?:\s+assignment)/i
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) return match[1].trim();
    }
    
    return null;
  },
  
  date: (text) => {
    // Look for dates in various formats
    const patterns = [
      // ISO format: YYYY-MM-DD
      /(\d{4}-\d{2}-\d{2})/i,
      // US format: MM/DD/YYYY or MM-DD-YYYY
      /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i,
      // Short format: MM/DD/YY
      /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2})/i,
      // Text format with year: Month Day, Year
      /(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}/i,
      // Text format without year: Month Day
      /(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}/i
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) return match[1].trim();
    }
    
    // Look for relative date references
    const relativePatterns = [
      /(?:due|on|for|by) (today|tomorrow|next week|next month)/i
    ];
    
    for (const pattern of relativePatterns) {
      const match = text.match(pattern);
      if (match) return match[1].trim();
    }
    
    return null;
  },
  
  count: (text) => {
    const patterns = [
      /(\d+) (?:questions|problems|exercises)/i,
      /generate (\d+)/i
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) return parseInt(match[1], 10);
    }
    
    return null;
  },
  
  status: (text) => {
    const patterns = [
      /status (?:of|is|as) (\d+)/i,
      /mark (?:as|with) status (\d+)/i,
      /set status (?:to|as) (\d+)/i
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) return parseInt(match[1], 10);
    }
    
    // Handle text status values
    const statusMap = {
      'not started': 0,
      'in progress': 1,
      'complete': 2,
      'completed': 2,
      'done': 2,
      'finished': 2
    };
    
    for (const [statusText, statusValue] of Object.entries(statusMap)) {
      if (text.toLowerCase().includes(statusText)) {
        return statusValue;
      }
    }
    
    return null;
  }
};

/**
 * Specialized entity extraction for create topic intent
 * Handles complex sentences like "Create a new Topic in Chemie which names Hydrogen"
 */
const extractCreateTopicEntities = (text) => {
  const normalizedText = text.toLowerCase();
  
  // First try to extract course title with standard methods
  let courseTitle = extractors.courseTitle(text);
  
  // Then try to extract topic title with standard methods
  let topicTitle = extractors.topicTitle(text);
  
  // If we have "in X which names Y" pattern
  const specificPattern = /in\s+["']?([^"']+?)["']?\s+which\s+names\s+["']?([^"']+?)["']?(?:\s|$)/i;
  const specificMatch = text.match(specificPattern);
  
  if (specificMatch) {
    courseTitle = specificMatch[1].trim();
    topicTitle = specificMatch[2].trim();
    return { courseTitle, title: topicTitle };
  }
  
  // If we have "in X named/called Y" pattern
  const namedPattern = /in\s+["']?([^"']+?)["']?\s+(?:named|called|titled)\s+["']?([^"']+?)["']?(?:\s|$)/i;
  const namedMatch = text.match(namedPattern);
  
  if (namedMatch) {
    courseTitle = namedMatch[1].trim();
    topicTitle = namedMatch[2].trim();
    return { courseTitle, title: topicTitle };
  }
  
  // For "Create topic Y in course X" pattern
  const topicInCoursePattern = /topic\s+["']?([^"']+?)["']?\s+in\s+(?:course\s+)?["']?([^"']+?)["']?(?:\s|$)/i;
  const topicInCourseMatch = text.match(topicInCoursePattern);
  
  if (topicInCourseMatch) {
    topicTitle = topicInCourseMatch[1].trim();
    courseTitle = topicInCourseMatch[2].trim();
    return { courseTitle, title: topicTitle };
  }
  
  // Check if a common connecting word is in the text
  const connectingWords = ['in', 'for', 'to', 'under', 'within'];
  let coursePart = '';
  let topicPart = '';
  
  for (const word of connectingWords) {
    if (normalizedText.includes(` ${word} `)) {
      const parts = text.split(new RegExp(`\\s${word}\\s`, 'i'));
      if (parts.length === 2) {
        // Guess that the second part contains the course
        coursePart = parts[1].trim();
        topicPart = parts[0].trim();
        
        // If the first part contains "topic", extract the topic name
        if (topicPart.toLowerCase().includes('topic')) {
          const topicNameMatch = topicPart.match(/topic\s+(?:called|named|titled|is|as)?\s*["']?([^"']+?)["']?(?:\s|$)/i);
          if (topicNameMatch && topicNameMatch[1]) {
            topicTitle = topicNameMatch[1].trim();
          }
        }
        
        // If course part contains a word that suggests it's a course
        if (coursePart.toLowerCase().match(/\b(course|class|subject)\b/)) {
          const courseNameMatch = coursePart.match(/\b(?:course|class|subject)\s+["']?([^"']+?)["']?(?:\s|$)/i);
          if (courseNameMatch && courseNameMatch[1]) {
            courseTitle = courseNameMatch[1].trim();
          }
        } else {
          // Just use the whole part as course name if not too long
          const words = coursePart.split(/\s+/);
          if (words.length <= 3) { // Assume a short phrase is the course name
            courseTitle = coursePart;
          }
        }
        
        break;
      }
    }
  }
  
  // Final fallback: if we have a course but no topic, or topic but no course
  if (!topicTitle && courseTitle) {
    // Try to find topic in the remaining text
    const remainingText = text.replace(new RegExp(`\\b${courseTitle}\\b`, 'i'), '');
    topicTitle = extractors.topicTitle(remainingText);
  } else if (topicTitle && !courseTitle) {
    // Try to find course in the remaining text
    const remainingText = text.replace(new RegExp(`\\b${topicTitle}\\b`, 'i'), '');
    courseTitle = extractors.courseTitle(remainingText);
  }
  
  return { 
    courseTitle, 
    title: topicTitle 
  };
};

/**
 * Analyzes user input to determine their intent using advanced NLP techniques
 * @param {string} userInput - The user's text input
 * @returns {Object} An object containing the detected intent and extracted parameters
 */
export function analyzeIntent(userInput) {
  if (!userInput || typeof userInput !== 'string') {
    return {
      intent: INTENT_TYPES.UNKNOWN,
      params: {},
      confidence: 0,
    };
  }
  
  const normalizedInput = userInput.toLowerCase().trim();
  
  // Step 1: Check explicit patterns (existing method)
  let highestConfidence = 0;
  let detectedIntent = INTENT_TYPES.UNKNOWN;
  let extractedParams = {};

  // Check each intent pattern for a match
  for (const intentObj of intentPatterns) {
    for (const pattern of intentObj.patterns) {
      const match = userInput.match(pattern);
      
      if (match) {
        const confidence = match[0].length / userInput.length;
        
        if (confidence > highestConfidence) {
          highestConfidence = confidence;
          detectedIntent = intentObj.intent;
          extractedParams = intentObj.extractorFn(userInput);
        }
      }
    }
  }
  
  // Step 2: If confidence is low, try keyword-based intent detection
  if (highestConfidence < 0.3) {
    let keywordMatches = {};
    
    // Initialize keyword match counts for each intent
    Object.keys(intentKeywords).forEach(intent => {
      keywordMatches[intent] = 0;
    });
    
    // Count keyword matches for each intent
    Object.entries(intentKeywords).forEach(([intent, keywords]) => {
      keywords.forEach(keyword => {
        if (normalizedInput.includes(keyword.toLowerCase())) {
          keywordMatches[intent] += 1;
        }
      });
    });
    
    // Find the intent with the most keyword matches
    let maxMatches = 0;
    let keywordIntent = INTENT_TYPES.UNKNOWN;
    
    Object.entries(keywordMatches).forEach(([intent, count]) => {
      if (count > maxMatches) {
        maxMatches = count;
        keywordIntent = intent;
      }
    });
    
    // If we found keyword matches, use this intent if it's better than pattern matching
    if (maxMatches > 0) {
      const keywordConfidence = 0.3 + (0.1 * Math.min(maxMatches, 5)); // Cap at 0.8
      
      if (keywordConfidence > highestConfidence) {
        highestConfidence = keywordConfidence;
        detectedIntent = keywordIntent;
        
        // Try to extract entities based on the detected intent
        if (detectedIntent === INTENT_TYPES.CREATE_TOPIC) {
          // Special handling for CREATE_TOPIC intent
          extractedParams = extractCreateTopicEntities(userInput);
        } else if (detectedIntent.includes('course')) {
          const courseTitle = extractors.courseTitle(userInput);
          const courseId = extractors.courseId(userInput);
          
          extractedParams = {
            title: courseTitle,
            id: courseId
          };
        } else if (detectedIntent.includes('topic') && detectedIntent !== INTENT_TYPES.CREATE_TOPIC) {
          const topicTitle = extractors.topicTitle(userInput);
          const topicId = extractors.topicId(userInput);
          const courseTitle = extractors.courseTitle(userInput);
          const courseId = extractors.courseId(userInput);
          
          extractedParams = {
            title: topicTitle,
            id: topicId,
            courseTitle: courseTitle,
            courseId: courseId
          };
        } else if (detectedIntent.includes('lesson')) {
          const lessonTitle = extractors.lessonTitle(userInput);
          const lessonId = extractors.lessonId(userInput);
          const topicTitle = extractors.topicTitle(userInput);
          const topicId = extractors.topicId(userInput);
          
          extractedParams = {
            title: lessonTitle,
            id: lessonId,
            topicTitle: topicTitle,
            topicId: topicId
          };
        } else if (detectedIntent.includes('assignment')) {
          const assignmentTitle = extractors.assignmentTitle(userInput);
          const assignmentId = extractors.assignmentId(userInput);
          const topicTitle = extractors.topicTitle(userInput);
          const topicId = extractors.topicId(userInput);
          const date = extractors.date(userInput);
          const status = extractors.status(userInput);
          
          extractedParams = {
            title: assignmentTitle,
            id: assignmentId,
            topicTitle: topicTitle,
            topicId: topicId,
            date: date,
            status: status
          };
        } else if (detectedIntent.includes('exam')) {
          const examTitle = extractors.examTitle(userInput);
          const examId = extractors.examId(userInput);
          const date = extractors.date(userInput);
          const status = extractors.status(userInput);
          
          extractedParams = {
            title: examTitle,
            id: examId,
            date: date,
            status: status
          };
        } else if (detectedIntent.includes('mindmap')) {
          const lessonTitle = extractors.lessonTitle(userInput);
          const lessonId = extractors.lessonId(userInput);
          
          extractedParams = {
            lessonTitle: lessonTitle,
            lessonId: lessonId
          };
        } else if (detectedIntent.includes('question')) {
          const lessonTitle = extractors.lessonTitle(userInput);
          const lessonId = extractors.lessonId(userInput);
          const count = extractors.count(userInput);
          
          extractedParams = {
            lessonTitle: lessonTitle,
            lessonId: lessonId,
            count: count || 5 // Default to 5 questions
          };
        } else if (detectedIntent.includes('practice_exam')) {
          const examTitle = extractors.examTitle(userInput);
          const examId = extractors.examId(userInput);
          const count = extractors.count(userInput);
          
          extractedParams = {
            examTitle: examTitle,
            examId: examId,
            count: count || 10 // Default to 10 questions
          };
        } else if (detectedIntent.includes('summary')) {
          const lessonTitle = extractors.lessonTitle(userInput);
          const lessonId = extractors.lessonId(userInput);
          
          extractedParams = {
            lessonTitle: lessonTitle,
            lessonId: lessonId
          };
        } else if (detectedIntent.includes('prestudy')) {
          const lessonTitle = extractors.lessonTitle(userInput);
          const lessonId = extractors.lessonId(userInput);
          const topicTitle = extractors.topicTitle(userInput);
          const courseTitle = extractors.courseTitle(userInput);
          
          extractedParams = {
            lessonTitle: lessonTitle,
            lessonId: lessonId,
            topicTitle: topicTitle,
            courseTitle: courseTitle
          };
        }
      }
    }
  }
  
  // Step 3: Extract contextual clues
  // Extract entity references even if they weren't picked up by the pattern matcher
  if (detectedIntent !== INTENT_TYPES.UNKNOWN && Object.keys(extractedParams).filter(k => extractedParams[k] !== null).length === 0) {
    if (detectedIntent.includes('course')) {
      const courseTitle = extractors.courseTitle(userInput);
      const courseId = extractors.courseId(userInput);
      
      if (courseTitle) extractedParams.title = courseTitle;
      if (courseId) extractedParams.id = courseId;
    } else if (detectedIntent.includes('topic')) {
      const topicTitle = extractors.topicTitle(userInput);
      const topicId = extractors.topicId(userInput);
      const courseTitle = extractors.courseTitle(userInput);
      const courseId = extractors.courseId(userInput);
      
      if (topicTitle) extractedParams.title = topicTitle;
      if (topicId) extractedParams.id = topicId;
      if (courseTitle) extractedParams.courseTitle = courseTitle;
      if (courseId) extractedParams.courseId = courseId;
    } else if (detectedIntent.includes('lesson')) {
      const lessonTitle = extractors.lessonTitle(userInput);
      const lessonId = extractors.lessonId(userInput);
      const topicTitle = extractors.topicTitle(userInput);
      const topicId = extractors.topicId(userInput);
      
      if (lessonTitle) extractedParams.title = lessonTitle;
      if (lessonId) extractedParams.id = lessonId;
      if (topicTitle) extractedParams.topicTitle = topicTitle;
      if (topicId) extractedParams.topicId = topicId;
    }
    
    // Continue with other entity types...
  }
  
  // Clean up extractedParams by removing null values
  Object.keys(extractedParams).forEach(key => {
    if (extractedParams[key] === null) {
      delete extractedParams[key];
    }
  });
  
  return {
    intent: detectedIntent,
    params: extractedParams,
    confidence: highestConfidence,
  };
}

