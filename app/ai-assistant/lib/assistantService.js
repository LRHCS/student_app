import { analyzeIntent, INTENT_TYPES } from './intentUtils';
import { analyzeIntentWithAI } from './aiIntentAnalyzer';
import {
  coursesAPI,
  topicsAPI,
  lessonsAPI,
  assignmentsAPI,
  examsAPI,
  getSupabaseClient,
  getUserSession
} from './supabaseUtils';
import {
  generateMindMap,
  generatePrestudy,
  generateQuestions,
  generatePracticeExam,
  generateNoteSummary
} from './aiUtils';

/**
 * AI Assistant Service
 * Handles processing user input, determining intent, and executing actions
 */
class AssistantService {
  constructor() {
    this.supabase = null;
    this.userId = null;
  }

  /**
   * Initialize the service with user context
   */
  async initialize() {
    if (!this.supabase) {
      this.supabase = getSupabaseClient();
      const session = await getUserSession(this.supabase);
      if (session) {
        this.userId = session.user.id;
      }
    }
    return !!this.userId;
  }

  /**
   * Normalize parameter names for consistent handling
   * @param {Object} params - Parameters from intent analysis
   * @returns {Object} Normalized parameters
   */
  normalizeParams(params) {
    const normalized = { ...params };
    
    // Handle course parameter variations
    if (params.courseTitle) normalized.course_title = params.courseTitle;
    if (params.course_title) normalized.courseTitle = params.course_title;
    if (params.courseTitle) normalized.title = params.courseTitle;
    
    // Handle topic parameter variations
    if (params.topicTitle) normalized.title = params.topicTitle;
    if (params.title && !normalized.topicTitle) normalized.topicTitle = params.title;
    
    // Handle lesson parameter variations
    if (params.lessonTitle) normalized.title = params.lessonTitle;
    
    // Handle assignment parameter variations
    if (params.assignmentTitle) normalized.title = params.assignmentTitle;
    
    // Handle exam parameter variations
    if (params.examTitle) normalized.title = params.examTitle;
    
    return normalized;
  }

  /**
   * Normalize a string for comparison by removing special characters and converting to lowercase
   * @param {string} str - The string to normalize
   * @returns {string} - Normalized string
   */
  normalizeString(str) {
    if (!str) return '';
    return str.toLowerCase().replace(/[^a-z0-9]/gi, '');
  }

  /**
   * Find a course by title with flexible matching
   * @param {string} title - The course title to search for
   * @returns {Promise<Object|null>} - The found course or null
   */
  async findCourseByTitle(title) {
    try {
      const courses = await coursesAPI.getAll(this.supabase, this.userId);
      console.log('Available courses:', courses.map(c => ({ id: c.id, title: c.title })));
      
      const normalizedSearchTitle = this.normalizeString(title);
      
      // Try exact match first
      let course = courses.find(c => c.title.toLowerCase() === title.toLowerCase());
      
      // If no exact match, try normalized match
      if (!course) {
        course = courses.find(c => {
          const normalizedCourseTitle = this.normalizeString(c.title);
          const result = normalizedCourseTitle === normalizedSearchTitle;
          console.log(`Comparing: "${c.title}" (${normalizedCourseTitle}) with "${title}" (${normalizedSearchTitle}) => ${result}`);
          return result;
        });
      }
      
      // If still no match, try substring match
      if (!course && normalizedSearchTitle.length > 3) {
        course = courses.find(c => {
          const normalizedCourseTitle = this.normalizeString(c.title);
          return normalizedCourseTitle.includes(normalizedSearchTitle) || 
                 normalizedSearchTitle.includes(normalizedCourseTitle);
        });
      }
      
      if (course) {
        console.log('Found matching course:', course.title, course.id);
      } else {
        console.log('No matching course found for:', title);
      }
      
      return course;
    } catch (error) {
      console.error('Error finding course by title:', error);
      return null;
    }
  }

  /**
   * Find a topic by title and optionally course title
   * @param {string} topicTitle - The topic title to find
   * @param {string} [courseTitle] - Optional course title to narrow search
   * @returns {Promise<{topic: Object, course: Object}|null>} - The found topic and its course, or null
   */
  async findTopicByTitle(topicTitle, courseTitle) {
    try {
      let topics = [];
      let course = null;
      
      if (courseTitle) {
        // If course title is provided, find the course first
        course = await this.findCourseByTitle(courseTitle);
        
        if (course) {
          // Get topics for this specific course - note we're no longer passing userId here
          topics = await topicsAPI.getAll(this.supabase, course.id);
          console.log(`Topics in course "${course.title}":`, topics.map(t => ({ id: t.id, title: t.title })));
        }
      } else {
        // No course title provided, search all courses
        const courses = await coursesAPI.getAll(this.supabase, this.userId);
        for (const c of courses) {
          // Note we're no longer passing userId here
          const courseTopics = await topicsAPI.getAll(this.supabase, c.id);
          topics = [...topics, ...courseTopics.map(t => ({ ...t, course: c }))];
        }
        console.log('All topics:', topics.map(t => ({ id: t.id, title: t.title, courseId: t.course_id })));
      }
      
      if (topics.length === 0) {
        console.log('No topics found to search through');
        return null;
      }
      
      const normalizedSearchTitle = this.normalizeString(topicTitle);
      
      // Try exact match first
      let topic = topics.find(t => t.title.toLowerCase() === topicTitle.toLowerCase());
      
      // If no exact match, try normalized match
      if (!topic) {
        topic = topics.find(t => {
          const normalizedTopicTitle = this.normalizeString(t.title);
          return normalizedTopicTitle === normalizedSearchTitle;
        });
      }
      
      // If still no match, try substring match for longer titles
      if (!topic && normalizedSearchTitle.length > 3) {
        topic = topics.find(t => {
          const normalizedTopicTitle = this.normalizeString(t.title);
          return normalizedTopicTitle.includes(normalizedSearchTitle) || 
                 normalizedSearchTitle.includes(normalizedTopicTitle);
        });
      }
      
      if (topic) {
        console.log('Found matching topic:', topic.title, topic.id);
        // If we didn't find a course earlier but found a topic with a course property
        if (!course && topic.course) {
          course = topic.course;
        }
        
        if (!course && topic.course_id) {
          // Try to get the course info if needed
          try {
            course = await coursesAPI.getById(this.supabase, topic.course_id);
          } catch (e) {
            console.error('Error getting course for topic:', e);
          }
        }
        
        return { topic, course };
      } else {
        console.log('No matching topic found for:', topicTitle);
        return null;
      }
      
    } catch (error) {
      console.error('Error finding topic by title:', error);
      return null;
    }
  }

  /**
   * Process user input and generate response
   * @param {string} userInput - The user's text input
   * @returns {Object} Response object with message and any data
   */
  async processInput(userInput) {
    try {
      // Make sure we're initialized
      const isInitialized = await this.initialize();
      if (!isInitialized) {
        return {
          message: "You need to be logged in to use the AI assistant.",
          success: false
        };
      }

      // Use AI-based intent analysis instead of regex pattern matching
      const { intent, params, confidence } = await analyzeIntentWithAI(userInput);
      
      // Normalize parameter names
      const normalizedParams = this.normalizeParams(params);
      
      // Enhanced logging for debugging
      console.log('========== AI INTENT ANALYSIS ==========');
      console.log('User input:', userInput);
      console.log('Detected intent:', intent);
      console.log('Confidence:', confidence);
      console.log('Original params:', JSON.stringify(params, null, 2));
      console.log('Normalized params:', JSON.stringify(normalizedParams, null, 2));
      console.log('=======================================');
      
      // Handle low confidence responses differently
      if (confidence < 0.4 && intent !== INTENT_TYPES.GREETING && intent !== INTENT_TYPES.HELP) {
        return this.handleLowConfidenceIntent(userInput, intent, normalizedParams, confidence);
      }
      
      // Handle the intent
      switch (intent) {
        // Course intents
        case INTENT_TYPES.CREATE_COURSE:
          return await this.handleCreateCourse(normalizedParams);
        case INTENT_TYPES.READ_COURSE:
          return await this.handleReadCourse(normalizedParams);
        case INTENT_TYPES.UPDATE_COURSE:
          return await this.handleUpdateCourse(normalizedParams);
        case INTENT_TYPES.DELETE_COURSE:
          return await this.handleDeleteCourse(normalizedParams);
        case INTENT_TYPES.LIST_COURSES:
          return await this.handleListCourses();
        
        // Topic intents
        case INTENT_TYPES.CREATE_TOPIC:
          return await this.handleCreateTopic(normalizedParams);
        case INTENT_TYPES.READ_TOPIC:
          return await this.handleReadTopic(normalizedParams);
        case INTENT_TYPES.UPDATE_TOPIC:
          return await this.handleUpdateTopic(normalizedParams);
        case INTENT_TYPES.DELETE_TOPIC:
          return await this.handleDeleteTopic(normalizedParams);
        case INTENT_TYPES.LIST_TOPICS:
          return await this.handleListTopics(normalizedParams);
        
        // Lesson intents
        case INTENT_TYPES.CREATE_LESSON:
          return await this.handleCreateLesson(normalizedParams);
        case INTENT_TYPES.READ_LESSON:
          return await this.handleReadLesson(normalizedParams);
        case INTENT_TYPES.UPDATE_LESSON:
          return await this.handleUpdateLesson(normalizedParams);
        case INTENT_TYPES.DELETE_LESSON:
          return await this.handleDeleteLesson(normalizedParams);
        case INTENT_TYPES.LIST_LESSONS:
          return await this.handleListLessons(normalizedParams);
        
        // Assignment intents
        case INTENT_TYPES.CREATE_ASSIGNMENT:
          return await this.handleCreateAssignment(normalizedParams);
        case INTENT_TYPES.READ_ASSIGNMENT:
          return await this.handleReadAssignment(normalizedParams);
        case INTENT_TYPES.UPDATE_ASSIGNMENT:
          return await this.handleUpdateAssignment(normalizedParams);
        case INTENT_TYPES.DELETE_ASSIGNMENT:
          return await this.handleDeleteAssignment(normalizedParams);
        case INTENT_TYPES.LIST_ASSIGNMENTS:
          return await this.handleListAssignments(normalizedParams);
        
        // Exam intents
        case INTENT_TYPES.CREATE_EXAM:
          return await this.handleCreateExam(normalizedParams);
        case INTENT_TYPES.READ_EXAM:
          return await this.handleReadExam(normalizedParams);
        case INTENT_TYPES.UPDATE_EXAM:
          return await this.handleUpdateExam(normalizedParams);
        case INTENT_TYPES.DELETE_EXAM:
          return await this.handleDeleteExam(normalizedParams);
        case INTENT_TYPES.LIST_EXAMS:
          return await this.handleListExams();
        
        // AI Generation intents
        case INTENT_TYPES.GENERATE_MINDMAP:
          return await this.handleGenerateMindMap(normalizedParams);
        case INTENT_TYPES.GENERATE_PRESTUDY:
          return await this.handleGeneratePrestudy(normalizedParams);
        case INTENT_TYPES.GENERATE_QUESTIONS:
          return await this.handleGenerateQuestions(normalizedParams);
        case INTENT_TYPES.GENERATE_PRACTICE_EXAM:
          return await this.handleGeneratePracticeExam(normalizedParams);
        case INTENT_TYPES.GENERATE_SUMMARY:
          return await this.handleGenerateSummary(normalizedParams);
        
        // General intents
        case INTENT_TYPES.GREETING:
          return this.handleGreeting();
        case INTENT_TYPES.HELP:
          return this.handleHelp();
        case INTENT_TYPES.UNKNOWN:
        default:
          return this.handleUnknownIntent(userInput);
      }
    } catch (error) {
      console.error('Assistant error:', error);
      return {
        message: `Sorry, I encountered an error: ${error.message}`,
        success: false
      };
    }
  }

  /**
   * Process user input with pre-analyzed intent
   * @param {string} userInput - The user's text input
   * @param {string} intent - The pre-analyzed intent
   * @param {Object} params - The pre-analyzed parameters
   * @param {number} confidence - The confidence level of the intent analysis
   * @returns {Object} Response object with message and any data
   */
  async processInputWithIntent(userInput, intent, params, confidence) {
    try {
      // Make sure we're initialized
      const isInitialized = await this.initialize();
      if (!isInitialized) {
        return {
          message: "You need to be logged in to use the AI assistant.",
          success: false
        };
      }

      // Normalize parameter names
      const normalizedParams = this.normalizeParams(params);

      // Enhanced logging for debugging
      console.log('========== AI INTENT ANALYSIS (PRE-ANALYZED) ==========');
      console.log('User input:', userInput);
      console.log('Detected intent:', intent);
      console.log('Confidence:', confidence);
      console.log('Original params:', JSON.stringify(params, null, 2));
      console.log('Normalized params:', JSON.stringify(normalizedParams, null, 2));
      console.log('=======================================');
      
      // Handle low confidence responses differently
      if (confidence < 0.4 && intent !== INTENT_TYPES.GREETING && intent !== INTENT_TYPES.HELP) {
        return this.handleLowConfidenceIntent(userInput, intent, normalizedParams, confidence);
      }
      
      // Handle the intent
      switch (intent) {
        // Course intents
        case INTENT_TYPES.CREATE_COURSE:
          return await this.handleCreateCourse(normalizedParams);
        case INTENT_TYPES.READ_COURSE:
          return await this.handleReadCourse(normalizedParams);
        case INTENT_TYPES.UPDATE_COURSE:
          return await this.handleUpdateCourse(normalizedParams);
        case INTENT_TYPES.DELETE_COURSE:
          return await this.handleDeleteCourse(normalizedParams);
        case INTENT_TYPES.LIST_COURSES:
          return await this.handleListCourses();
        
        // Topic intents
        case INTENT_TYPES.CREATE_TOPIC:
          return await this.handleCreateTopic(normalizedParams);
        case INTENT_TYPES.READ_TOPIC:
          return await this.handleReadTopic(normalizedParams);
        case INTENT_TYPES.UPDATE_TOPIC:
          return await this.handleUpdateTopic(normalizedParams);
        case INTENT_TYPES.DELETE_TOPIC:
          return await this.handleDeleteTopic(normalizedParams);
        case INTENT_TYPES.LIST_TOPICS:
          return await this.handleListTopics(normalizedParams);
        
        // Lesson intents
        case INTENT_TYPES.CREATE_LESSON:
          return await this.handleCreateLesson(normalizedParams);
        case INTENT_TYPES.READ_LESSON:
          return await this.handleReadLesson(normalizedParams);
        case INTENT_TYPES.UPDATE_LESSON:
          return await this.handleUpdateLesson(normalizedParams);
        case INTENT_TYPES.DELETE_LESSON:
          return await this.handleDeleteLesson(normalizedParams);
        case INTENT_TYPES.LIST_LESSONS:
          return await this.handleListLessons(normalizedParams);
        
        // Assignment intents
        case INTENT_TYPES.CREATE_ASSIGNMENT:
          return await this.handleCreateAssignment(normalizedParams);
        case INTENT_TYPES.READ_ASSIGNMENT:
          return await this.handleReadAssignment(normalizedParams);
        case INTENT_TYPES.UPDATE_ASSIGNMENT:
          return await this.handleUpdateAssignment(normalizedParams);
        case INTENT_TYPES.DELETE_ASSIGNMENT:
          return await this.handleDeleteAssignment(normalizedParams);
        case INTENT_TYPES.LIST_ASSIGNMENTS:
          return await this.handleListAssignments(normalizedParams);
        
        // Exam intents
        case INTENT_TYPES.CREATE_EXAM:
          return await this.handleCreateExam(normalizedParams);
        case INTENT_TYPES.READ_EXAM:
          return await this.handleReadExam(normalizedParams);
        case INTENT_TYPES.UPDATE_EXAM:
          return await this.handleUpdateExam(normalizedParams);
        case INTENT_TYPES.DELETE_EXAM:
          return await this.handleDeleteExam(normalizedParams);
        case INTENT_TYPES.LIST_EXAMS:
          return await this.handleListExams();
        
        // AI Generation intents
        case INTENT_TYPES.GENERATE_MINDMAP:
          return await this.handleGenerateMindMap(normalizedParams);
        case INTENT_TYPES.GENERATE_PRESTUDY:
          return await this.handleGeneratePrestudy(normalizedParams);
        case INTENT_TYPES.GENERATE_QUESTIONS:
          return await this.handleGenerateQuestions(normalizedParams);
        case INTENT_TYPES.GENERATE_PRACTICE_EXAM:
          return await this.handleGeneratePracticeExam(normalizedParams);
        case INTENT_TYPES.GENERATE_SUMMARY:
          return await this.handleGenerateSummary(normalizedParams);
        
        // General intents
        case INTENT_TYPES.GREETING:
          return this.handleGreeting();
        case INTENT_TYPES.HELP:
          return this.handleHelp();
        case INTENT_TYPES.UNKNOWN:
        default:
          return this.handleUnknownIntent(userInput);
      }
    } catch (error) {
      console.error('Assistant error:', error);
      return {
        message: `Sorry, I encountered an error: ${error.message}`,
        success: false
      };
    }
  }

  // ---- Course handlers ----
  
  async handleCreateCourse(params) {
    try {
      if (!params.title) {
        return {
          message: "Please provide a title for your new course.",
          success: false
        };
      }
      
      const course = await coursesAPI.create(this.supabase, this.userId, {
        title: params.title
      });
      
      return {
        message: `Course "${course.title}" has been created!`,
        data: course,
        success: true
      };
    } catch (error) {
      console.error('Create course error:', error);
      return {
        message: `Sorry, I couldn't create the course: ${error.message}`,
        success: false
      };
    }
  }
  
  async handleReadCourse(params) {
    try {
      if (!params.id && !params.title) {
        return {
          message: "Please provide either a course ID or title to look up.",
          success: false
        };
      }
      
      let course;
      if (params.id) {
        course = await coursesAPI.getById(this.supabase, params.id);
      } else {
        // If only title is provided, we need to find the course by title
        const courses = await coursesAPI.getAll(this.supabase, this.userId);
        course = courses.find(c => c.title.toLowerCase() === params.title.toLowerCase());
        
        if (!course) {
          return {
            message: `I couldn't find a course titled "${params.title}".`,
            success: false
          };
        }
      }
      
      return {
        message: `Here is your course: ${course.title}`,
        data: course,
        success: true
      };
    } catch (error) {
      console.error('Read course error:', error);
      return {
        message: `Sorry, I couldn't retrieve the course: ${error.message}`,
        success: false
      };
    }
  }
  
  async handleUpdateCourse(params) {
    try {
      if (!params.id) {
        return {
          message: "Please provide a course ID to update.",
          success: false
        };
      }
      
      if (!params.title && params.order === null) {
        return {
          message: "Please provide either a new title or order to update.",
          success: false
        };
      }
      
      const course = await coursesAPI.update(this.supabase, params.id, {
        title: params.title,
        order: params.order
      });
      
      return {
        message: `Course "${course.title}" has been updated!`,
        data: course,
        success: true
      };
    } catch (error) {
      console.error('Update course error:', error);
      return {
        message: `Sorry, I couldn't update the course: ${error.message}`,
        success: false
      };
    }
  }
  
  async handleDeleteCourse(params) {
    try {
      // Use courseTitle as an alternative to title
      if (!params.id && !params.title && !params.courseTitle) {
        return {
          message: "Please provide either a course ID or title to delete.",
          success: false
        };
      }
      
      let courseId = params.id;
      // If we don't have a direct ID, try to find the course by title
      if (!courseId) {
        // Try courseTitle first, fall back to title
        const courseTitle = params.courseTitle || params.title;
        
        // If title is provided, we need to find the course by title
        const courses = await coursesAPI.getAll(this.supabase, this.userId);
        
        // Log available courses for debugging
        console.log('Available courses for deletion:', courses.map(c => ({ id: c.id, title: c.title })));
        console.log('Looking for course title:', courseTitle);
        
        // Try exact match first
        let course = courses.find(c => c.title.toLowerCase() === courseTitle.toLowerCase());
        
        // If no exact match, try with our flexible matching method
        if (!course) {
          course = await this.findCourseByTitle(courseTitle);
        }
        
        if (!course) {
          return {
            message: `I couldn't find a course titled "${courseTitle}".`,
            success: false
          };
        }
        
        console.log('Found course to delete:', course.id, course.title);
        courseId = course.id;
      }
      
      await coursesAPI.delete(this.supabase, courseId);
      
      return {
        message: `The course has been deleted.`,
        success: true
      };
    } catch (error) {
      console.error('Delete course error:', error);
      return {
        message: `Sorry, I couldn't delete the course: ${error.message}`,
        success: false
      };
    }
  }
  
  async handleListCourses() {
    try {
      const courses = await coursesAPI.getAll(this.supabase, this.userId);
      
      if (courses.length === 0) {
        return {
          message: "You don't have any courses yet.",
          data: [],
          success: true
        };
      }
      
      const courseList = courses.map(c => `- ${c.title}`).join('\n');
      return {
        message: `Your courses:\n${courseList}`,
        data: courses,
        success: true
      };
    } catch (error) {
      console.error('List courses error:', error);
      return {
        message: `Sorry, I couldn't list your courses: ${error.message}`,
        success: false
      };
    }
  }

  // ---- Topic handlers ----
  
  // Add similarly structured handlers for topics, lessons, etc.
  
  // For brevity, we're only implementing a few handlers for demonstration
  
  async handleCreateTopic(params) {
    try {
      if (!params.title) {
        return {
          message: "Please provide a title for your new topic.",
          success: false
        };
      }
      
      let courseId = params.courseId;
      
      // If courseId is not provided but courseTitle is, find the course by title
      if (!courseId && params.courseTitle) {
        const courses = await coursesAPI.getAll(this.supabase, this.userId);
        const course = courses.find(c => c.title.toLowerCase() === params.courseTitle.toLowerCase());
        
        if (!course) {
          return {
            message: `I couldn't find a course titled "${params.courseTitle}". Please specify a valid course.`,
            success: false
          };
        }
        
        courseId = course.id;
      }
      
      if (!courseId) {
        return {
          message: "Please specify which course this topic belongs to.",
          success: false
        };
      }
      
      // Verify that the course ID exists before creating the topic
      try {
        const course = await coursesAPI.getById(this.supabase, courseId);
        if (!course) {
          return {
            message: `I couldn't find a course with ID "${courseId}". Please specify a valid course.`,
            success: false
          };
        }
      } catch (error) {
        console.error('Course verification error:', error);
        return {
          message: `I couldn't verify the course: ${error.message}. Please specify a valid course.`,
          success: false
        };
      }
      
      // Use courseId as the parameter name (not course_id) to match what topicsAPI.create expects
      const topic = await topicsAPI.create(this.supabase, this.userId, {
        title: params.title,
        courseId: courseId // Changed from course_id to courseId
      });
      
      return {
        message: `Topic "${topic.title}" has been created in the course!`,
        data: topic,
        success: true
      };
    } catch (error) {
      console.error('Create topic error:', error);
      return {
        message: `Sorry, I couldn't create the topic: ${error.message}`,
        success: false
      };
    }
  }
  
  async handleReadTopic(params) {
    try {
      // Support both title and topicTitle parameters
      const topicTitle = params.topicTitle || params.title;
      
      if (!params.id && !topicTitle) {
        return {
          message: "Please provide either a topic ID or title to look up.",
          success: false
        };
      }
      
      // If we have a topic ID directly, use it
      if (params.id) {
        const topic = await topicsAPI.getById(this.supabase, params.id);
        if (!topic) {
          return {
            message: `I couldn't find a topic with ID "${params.id}".`,
            success: false
          };
        }
        
        return {
          message: `Here is your topic: ${topic.title}`,
          data: topic,
          success: true
        };
      } 
      // Otherwise find the topic by title
      else {
        // Use our utility function to find the topic
        const result = await this.findTopicByTitle(topicTitle, params.courseTitle);
        
        if (!result || !result.topic) {
          return {
            message: `I couldn't find a topic titled "${topicTitle}"${params.courseTitle ? ` in the course "${params.courseTitle}"` : ''}.`,
            success: false
          };
        }
        
        return {
          message: `Here is your topic: ${result.topic.title}`,
          data: result.topic,
          course: result.course,
          success: true
        };
      }
    } catch (error) {
      console.error('Read topic error:', error);
      return {
        message: `Sorry, I couldn't retrieve the topic: ${error.message}`,
        success: false
      };
    }
  }
  
  async handleUpdateTopic(params) {
    try {
      // Support both title and topicTitle parameters
      const topicTitle = params.topicTitle || params.title;
      
      if (!params.id && !topicTitle) {
        return {
          message: "Please provide either a topic ID or title to update.",
          success: false
        };
      }
      
      let topicId = params.id;
      
      // If we don't have a topic ID directly, find the topic by title
      if (!topicId) {
        // Use our utility function to find the topic
        const result = await this.findTopicByTitle(topicTitle, params.courseTitle);
        
        if (!result || !result.topic) {
          return {
            message: `I couldn't find a topic titled "${topicTitle}"${params.courseTitle ? ` in the course "${params.courseTitle}"` : ''}.`,
            success: false
          };
        }
        
        topicId = result.topic.id;
      }
      
      // Check if we have anything to update
      if (!params.newTitle && !params.courseId) {
        return {
          message: "Please provide a new title or course ID to update.",
          success: false
        };
      }
      
      // Prepare update data
      const updateData = {};
      if (params.newTitle) updateData.title = params.newTitle;
      if (params.courseId) updateData.course_id = params.courseId;
      
      // Update the topic
      const topic = await topicsAPI.update(this.supabase, topicId, updateData);
      
      return {
        message: `Topic "${topic.title}" has been updated!`,
        data: topic,
        success: true
      };
    } catch (error) {
      console.error('Update topic error:', error);
      return {
        message: `Sorry, I couldn't update the topic: ${error.message}`,
        success: false
      };
    }
  }
  
  async handleDeleteTopic(params) {
    try {
      // Accept either id, title or topicTitle
      const topicTitle = params.topicTitle || params.title;
      
      if (!params.id && !topicTitle) {
        return {
          message: "Please provide either a topic ID or title to delete.",
          success: false
        };
      }
      
      // Print detailed debug information
      console.log('DELETE TOPIC DEBUG INFO:');
      console.log('Topic title to delete:', topicTitle);
      console.log('Course title to search:', params.courseTitle);
      
      let topicId = params.id;
      
      // If we have a topic ID directly, use it
      if (topicId) {
        console.log('Using provided topic ID:', topicId);
      } 
      // Otherwise find the topic by title
      else if (topicTitle) {
        // Use our new utility function to find the topic
        const result = await this.findTopicByTitle(topicTitle, params.courseTitle);
        
        if (!result || !result.topic) {
          return {
            message: `I couldn't find a topic titled "${topicTitle}"${params.courseTitle ? ` in the course "${params.courseTitle}"` : ''}.`,
            success: false
          };
        }
        
        const { topic, course } = result;
        console.log(`Found topic "${topic.title}" (${topic.id}) in course "${course?.title || 'unknown'}" (${course?.id || topic.course_id})`);
        
        topicId = topic.id;
      }
      
      // Delete the topic
      await topicsAPI.delete(this.supabase, topicId);
      
      return {
        message: `The topic "${topicTitle || 'with ID ' + topicId}" has been deleted.`,
        success: true
      };
    } catch (error) {
      console.error('Delete topic error:', error);
      return {
        message: `Sorry, I couldn't delete the topic: ${error.message}`,
        success: false
      };
    }
  }
  
  async handleListTopics(params) {
    try {
      let topics = [];
      
      // If courseTitle is provided, find the course first
      if (params.courseTitle) {
        const course = await this.findCourseByTitle(params.courseTitle);
        
        if (!course) {
          return {
            message: `I couldn't find a course with the title "${params.courseTitle}".`,
            success: false
          };
        }
        
        topics = await topicsAPI.getAll(this.supabase, course.id);
        
        if (topics.length === 0) {
          return {
            message: `There are no topics in the course "${course.title}".`,
            data: [],
            course,
            success: true
          };
        }
        
        const topicsList = topics.map(topic => `- ${topic.title}`).join('\n');
        return {
          message: `Here are the topics in "${course.title}":\n${topicsList}`,
          data: topics,
          course,
          success: true
        };
      } 
      // If no courseTitle, list all topics for the user
      else {
        const courses = await coursesAPI.getAll(this.supabase, this.userId);
        let allTopics = [];
        
        for (const course of courses) {
          const courseTopics = await topicsAPI.getAll(this.supabase, course.id);
          allTopics = [...allTopics, ...courseTopics.map(topic => ({
            ...topic,
            courseName: course.title
          }))];
        }
        
        if (allTopics.length === 0) {
          return {
            message: "You don't have any topics in any of your courses yet.",
            data: [],
            success: true
          };
        }
        
        // Group topics by course
        const topicsByCourseName = {};
        for (const topic of allTopics) {
          if (!topicsByCourseName[topic.courseName]) {
            topicsByCourseName[topic.courseName] = [];
          }
          topicsByCourseName[topic.courseName].push(topic);
        }
        
        let response = "Here are all your topics:\n";
        for (const [courseName, courseTopics] of Object.entries(topicsByCourseName)) {
          response += `\n${courseName}:\n`;
          response += courseTopics.map(topic => `- ${topic.title}`).join('\n');
        }
        
        return {
          message: response,
          data: allTopics,
          success: true
        };
      }
    } catch (error) {
      console.error('List topics error:', error);
      return {
        message: `Sorry, I couldn't list the topics: ${error.message}`,
        success: false
      };
    }
  }

  // ---- Lesson handlers ----
  
  async handleCreateLesson(params) {
    try {
      if (!params.title || !params.topicId) {
        return {
          message: "Please provide a lesson title and topic ID",
          success: false
        };
      }

      const lesson = await lessonsAPI.create(this.supabase, this.userId, {
        title: params.title,
        topicId: params.topicId,
        order: params.order
      });

      return {
        message: `Created lesson "${lesson.title}" successfully`,
        success: true,
        data: lesson
      };
    } catch (error) {
      return {
        message: `Failed to create lesson: ${error.message}`,
        success: false
      };
    }
  }

  async handleReadLesson(params) {
    try {
      if (!params.lessonId) {
        return {
          message: "Please provide a lesson ID",
          success: false
        };
      }

      const lesson = await lessonsAPI.getById(this.supabase, params.lessonId);
      
      if (!lesson) {
        return {
          message: "Lesson not found",
          success: false
        };
      }

      return {
        message: `Found lesson "${lesson.title}"`,
        success: true,
        data: lesson
      };
    } catch (error) {
      return {
        message: `Failed to read lesson: ${error.message}`,
        success: false
      };
    }
  }

  async handleUpdateLesson(params) {
    try {
      if (!params.lessonId || !params.title) {
        return {
          message: "Please provide a lesson ID and updated title",
          success: false
        };
      }

      const lesson = await lessonsAPI.update(this.supabase, params.lessonId, {
        title: params.title,
        topicId: params.topicId,
        order: params.order
      });

      return {
        message: `Updated lesson "${lesson.title}" successfully`,
        success: true,
        data: lesson
      };
    } catch (error) {
      return {
        message: `Failed to update lesson: ${error.message}`,
        success: false
      };
    }
  }

  async handleDeleteLesson(params) {
    try {
      if (!params.lessonId) {
        return {
          message: "Please provide a lesson ID",
          success: false
        };
      }

      await this.supabase
        .from('lessons')
        .delete()
        .eq('id', params.lessonId);

      return {
        message: "Lesson deleted successfully",
        success: true
      };
    } catch (error) {
      return {
        message: `Failed to delete lesson: ${error.message}`,
        success: false
      };
    }
  }

  async handleListLessons(params) {
    try {
      const lessons = await lessonsAPI.getAll(this.supabase, this.userId, params.topicId);
      
      return {
        message: `Found ${lessons.length} lessons`,
        success: true,
        data: lessons
      };
    } catch (error) {
      return {
        message: `Failed to list lessons: ${error.message}`,
        success: false
      };
    }
  }

  // ---- Assignment handlers ----
  
  async handleCreateAssignment(params) {
    try {
      if (!params.title || !params.topicId || !params.dueDate) {
        return {
          message: "Please provide an assignment title, topic ID, and due date",
          success: false
        };
      }

      const { data: assignment, error } = await this.supabase
        .from('assignments')
        .insert({
          title: params.title,
          topic_id: params.topicId,
          date: params.dueDate,
          uid: this.userId
        })
        .select()
        .single();

      if (error) throw error;

      return {
        message: `Created assignment "${assignment.title}" successfully`,
        success: true,
        data: assignment
      };
    } catch (error) {
      return {
        message: `Failed to create assignment: ${error.message}`,
        success: false
      };
    }
  }

  async handleReadAssignment(params) {
    try {
      if (!params.assignmentId) {
        return {
          message: "Please provide an assignment ID",
          success: false
        };
      }

      const { data: assignment, error } = await this.supabase
        .from('assignments')
        .select('*')
        .eq('id', params.assignmentId)
        .single();

      if (error) throw error;
      
      if (!assignment) {
        return {
          message: "Assignment not found",
          success: false
        };
      }

      return {
        message: `Found assignment "${assignment.title}"`,
        success: true,
        data: assignment
      };
    } catch (error) {
      return {
        message: `Failed to read assignment: ${error.message}`,
        success: false
      };
    }
  }

  async handleUpdateAssignment(params) {
    try {
      if (!params.assignmentId) {
        return {
          message: "Please provide an assignment ID",
          success: false
        };
      }

      const updateData = {};
      if (params.title) updateData.title = params.title;
      if (params.dueDate) updateData.date = params.dueDate;
      if (params.topicId) updateData.topic_id = params.topicId;

      const { data: assignment, error } = await this.supabase
        .from('assignments')
        .update(updateData)
        .eq('id', params.assignmentId)
        .select()
        .single();

      if (error) throw error;

      return {
        message: `Updated assignment "${assignment.title}" successfully`,
        success: true,
        data: assignment
      };
    } catch (error) {
      return {
        message: `Failed to update assignment: ${error.message}`,
        success: false
      };
    }
  }

  async handleDeleteAssignment(params) {
    try {
      if (!params.assignmentId) {
        return {
          message: "Please provide an assignment ID",
          success: false
        };
      }

      const { error } = await this.supabase
        .from('assignments')
        .delete()
        .eq('id', params.assignmentId);

      if (error) throw error;

      return {
        message: "Assignment deleted successfully",
        success: true
      };
    } catch (error) {
      return {
        message: `Failed to delete assignment: ${error.message}`,
        success: false
      };
    }
  }

  async handleListAssignments(params) {
    try {
      const query = this.supabase
        .from('assignments')
        .select('*')
        .eq('uid', this.userId);

      if (params.topicId) {
        query.eq('topic_id', params.topicId);
      }

      const { data: assignments, error } = await query;

      if (error) throw error;

      return {
        message: `Found ${assignments.length} assignments`,
        success: true,
        data: assignments
      };
    } catch (error) {
      return {
        message: `Failed to list assignments: ${error.message}`,
        success: false
      };
    }
  }

  // ---- Exam handlers ----
  
  async handleCreateExam(params) {
    try {
      if (!params.title || !params.date || !params.topicIds || params.topicIds.length === 0) {
        return {
          message: "Please provide an exam title, date, and at least one topic ID",
          success: false
        };
      }

      // Create the exam
      const { data: exam, error: examError } = await this.supabase
        .from('exams')
        .insert({
          title: params.title,
          date: params.date,
          uid: this.userId
        })
        .select()
        .single();

      if (examError) throw examError;

      // Create relationships in topic_exams table
      const topicExamRelations = params.topicIds.map(topicId => ({
        topic_id: topicId,
        exam_id: exam.id
      }));

      const { error: relationError } = await this.supabase
        .from('topic_exams')
        .insert(topicExamRelations);

      if (relationError) throw relationError;

      return {
        message: `Created exam "${exam.title}" successfully`,
        success: true,
        data: exam
      };
    } catch (error) {
      return {
        message: `Failed to create exam: ${error.message}`,
        success: false
      };
    }
  }

  async handleReadExam(params) {
    try {
      const { examId } = params;

      // Get exam details
      const { data: exam, error: examError } = await this.supabase
        .from('exams')
        .select('*')
        .eq('id', examId)
        .single();

      if (examError) throw examError;

      // Get topics that are associated with this exam through topic_exams
      const { data: topicExams, error: topicExamsError } = await this.supabase
        .from('topic_exams')
        .select(`
          topic:topic_id (
            id,
            title,
            courses (
              title
            )
          )
        `)
        .eq('exam_id', examId);

      if (topicExamsError) throw topicExamsError;

      // Format response
      const formattedTopics = topicExams.map(te => ({
        id: te.topic.id,
        title: te.topic.title,
        courseName: te.topic.courses?.title || 'Unknown Course'
      }));

      return {
        success: true,
        data: {
          exam,
          topics: formattedTopics
        }
      };
    } catch (error) {
      console.error('Error in handleReadExam:', error);
      return {
        success: false,
        error: 'Failed to read exam details'
      };
    }
  }

  async handleUpdateExam(params) {
    try {
      const { examId, title, date, topics: newTopicIds } = params;
      
      // First update the exam itself
      const { error: examError } = await this.supabase
        .from('exams')
        .update({ title, date })
        .eq('id', examId);
        
      if (examError) throw examError;

      if (newTopicIds && newTopicIds.length > 0) {
        // Get current topic-exam relationships
        const { data: currentTopicExams } = await this.supabase
          .from('topic_exams')
          .select('topic_id')
          .eq('exam_id', examId);

        const currentTopicIds = currentTopicExams.map(te => te.topic_id);

        // Remove relationships that are no longer needed
        const topicIdsToRemove = currentTopicIds.filter(id => !newTopicIds.includes(id));
        if (topicIdsToRemove.length > 0) {
          const { error: removeError } = await this.supabase
            .from('topic_exams')
            .delete()
            .eq('exam_id', examId)
            .in('topic_id', topicIdsToRemove);

          if (removeError) throw removeError;
        }

        // Add new relationships
        const topicIdsToAdd = newTopicIds.filter(id => !currentTopicIds.includes(id));
        if (topicIdsToAdd.length > 0) {
          const newRelations = topicIdsToAdd.map(topicId => ({
            topic_id: topicId,
            exam_id: examId
          }));

          const { error: addError } = await this.supabase
            .from('topic_exams')
            .insert(newRelations);

          if (addError) throw addError;
        }
      }

      return {
        success: true,
        message: 'Exam updated successfully'
      };
    } catch (error) {
      console.error('Error in handleUpdateExam:', error);
      return {
        success: false,
        error: 'Failed to update exam'
      };
    }
  }

  async handleDeleteExam(params) {
    try {
      const { examId } = params;

      // First remove all relationships from topic_exams
      const { error: deleteRelationsError } = await this.supabase
        .from('topic_exams')
        .delete()
        .eq('exam_id', examId);

      if (deleteRelationsError) throw deleteRelationsError;

      // Then delete the exam
      const { error: deleteExamError } = await this.supabase
        .from('exams')
        .delete()
        .eq('id', examId);

      if (deleteExamError) throw deleteExamError;

      return { success: true };
    } catch (error) {
      console.error('Error deleting exam:', error);
      throw error;
    }
  }

  async handleListExams() {
    try {
      // Get all exams for the user
      const { data: exams, error: examsError } = await this.supabase
        .from('exams')
        .select('*')
        .eq('uid', this.userId);

      if (examsError) throw examsError;

      // For each exam, get its topics through topic_exams
      const examsWithTopics = await Promise.all(exams.map(async exam => {
        const topics = await this.getTopicsForExam(exam.id);
        return {
          ...exam,
          topics
        };
      }));

      return {
        message: `Found ${exams.length} exams`,
        success: true,
        data: examsWithTopics
      };
    } catch (error) {
      return {
        message: `Failed to list exams: ${error.message}`,
        success: false
      };
    }
  }

  // ---- AI Generation handlers ----
  
  async handleGenerateMindMap(params) {
    try {
      if (!params.lessonId) {
        return {
          message: "Please provide a lesson ID",
          success: false
        };
      }

      const data = await generateMindMap(params.lessonId);

      return {
        message: "Mind map generated successfully",
        success: true,
        data: data
      };
    } catch (error) {
      return {
        message: `Failed to generate mind map: ${error.message}`,
        success: false
      };
    }
  }

  async handleGeneratePrestudy(params) {
    try {
      if (!params.lessonId) {
        return {
          message: "Please provide a lesson ID",
          success: false
        };
      }

      const response = await fetch('/api/generatePrestudy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          lessonId: params.lessonId,
          title: params.title,
          topicTitle: params.topicTitle,
          courseTitle: params.courseTitle
        }),
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Error generating prestudy');
      }

      return {
        message: "Prestudy material generated successfully",
        success: true,
        data: data
      };
    } catch (error) {
      return {
        message: `Failed to generate prestudy material: ${error.message}`,
        success: false
      };
    }
  }

  async handleGenerateQuestions(params) {
    try {
      if (!params.lessonId) {
        return {
          message: "Please provide a lesson ID",
          success: false
        };
      }

      const response = await fetch('/api/generateQuestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          lessonId: params.lessonId,
          count: params.count || 5
        }),
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Error generating questions');
      }

      return {
        message: "Practice questions generated successfully",
        success: true,
        data: data
      };
    } catch (error) {
      return {
        message: `Failed to generate practice questions: ${error.message}`,
        success: false
      };
    }
  }

  async handleGeneratePracticeExam(params) {
    try {
      if (!params.examId) {
        return {
          message: "Please provide an exam ID",
          success: false
        };
      }

      // Get exam with related topics and their lessons
      const { data: exam, error } = await this.supabase
        .from('exams')
        .select(`
          id,
          title,
          topics!inner (
            id,
            title,
            lessons (
              id,
              title,
              practice_question
            )
          )
        `)
        .eq('id', params.examId)
        .single();

      if (error) throw error;

      // Extract all lessons from the topics
      const lessons = exam.topics.flatMap(t => 
        t.lessons.filter(l => l.practice_question?.questions)
      );

      if (!lessons.length) {
        return {
          message: "No practice questions found for this exam",
          success: false
        };
      }

      // Extract all questions from lessons
      const allQuestions = lessons.flatMap(lesson => 
        lesson.practice_question.questions.map(q => ({
          ...q,
          lessonTitle: lesson.title
        }))
      );

      // Randomly select questions
      const selectedQuestions = [];
      const numQuestions = Math.min(allQuestions.length, 10); // Select up to 10 questions

      while (selectedQuestions.length < numQuestions) {
        const randomIndex = Math.floor(Math.random() * allQuestions.length);
        const question = allQuestions[randomIndex];
        
        // Only add if not already selected
        if (!selectedQuestions.some(q => q.id === question.id)) {
          selectedQuestions.push(question);
        }
      }

      return {
        message: "Practice exam generated successfully",
        success: true,
        data: {
          title: exam.title,
          questions: selectedQuestions
        }
      };
    } catch (error) {
      return {
        message: `Failed to generate practice exam: ${error.message}`,
        success: false
      };
    }
  }

  async handleGenerateSummary(params) {
    try {
      if (!params.lessonId) {
        return {
          message: "Please provide a lesson ID",
          success: false
        };
      }

      const response = await fetch('/api/generateSummary', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          lessonId: params.lessonId
        }),
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Error generating summary');
      }

      return {
        message: "Summary generated successfully",
        success: true,
        data: data
      };
    } catch (error) {
      return {
        message: `Failed to generate summary: ${error.message}`,
        success: false
      };
    }
  }

  handleGreeting() {
    const greetings = [
      "Hello! How can I help you with your studies today?",
      "Hi there! What would you like to do with your courses or study materials?",
      "Hey! I'm your study assistant. How can I help you organize your learning?",
      "Greetings! What can I help you with today?"
    ];
    
    const randomGreeting = greetings[Math.floor(Math.random() * greetings.length)];
    
    return {
      message: randomGreeting,
      success: true
    };
  }
  
  handleHelp() {
    return {
      message: `I'm your study assistant! Here's what I can do:
      
1. Manage Courses:
   - Create a new course: "Create a new course called [title]"
   - View a course: "Show me the course [title]"
   - Update a course: "Update course [id] with title [new title]"
   - Delete a course: "Delete course [id]"
   - List courses: "Show all my courses"

2. Manage Topics:
   - Create a topic: "Create a new topic called [title] for course [course title]"
   - And similar commands for viewing, updating, deleting, and listing topics

3. Manage Lessons:
   - Create a lesson: "Create a new lesson called [title] for topic [topic title]"
   - And similar commands for viewing, updating, deleting, and listing lessons

4. Manage Assignments:
   - Create an assignment: "Create a new assignment called [title] for topic [topic title] due on [date]"
   - And similar commands for viewing, updating, deleting, and listing assignments

5. Manage Exams:
   - Create an exam: "Create a new exam called [title] on [date]"
   - And similar commands for viewing, updating, deleting, and listing exams

6. AI Features:
   - Generate a mind map: "Generate a mind map for lesson [lesson title]"
   - Generate pre-study material: "Generate pre-study material for lesson [lesson title]"
   - Generate practice questions: "Generate 5 practice questions for lesson [lesson title]"
   - Generate a practice exam: "Generate a practice exam for exam [exam title]"
   - Generate a summary: "Summarize lesson [lesson title]"
      `,
      success: true
    };
  }
  
  handleUnknownIntent(userInput) {
    return {
      message: `I'm not sure what you want to do. Try asking for "help" to see what commands I understand.`,
      success: false
    };
  }

  /**
   * Handle cases where the AI is not confident about the intent
   * @param {string} userInput - The original user input
   * @param {string} intent - The detected intent (low confidence)
   * @param {Object} params - The extracted parameters
   * @param {number} confidence - The confidence score
   * @returns {Object} A response asking for clarification
   */
  handleLowConfidenceIntent(userInput, intent, params, confidence) {
    // Try to clarify what the user might be trying to do
    let clarificationMessage = "";
    
    if (intent.includes('course')) {
      clarificationMessage = `It seems you're asking about courses. Could you try rephrasing to be more specific about what you want to do with a course?`;
    } else if (intent.includes('topic')) {
      clarificationMessage = `I think you're asking about topics. Could you provide more details about what specific topic you're referring to and what you want to do with it?`;
    } else if (intent.includes('lesson')) {
      clarificationMessage = `I believe you're asking about lessons. Could you clarify which lesson you're referring to and what you want to do?`;
    } else if (intent.includes('assignment')) {
      clarificationMessage = `It looks like you're asking about assignments. Could you specify which assignment and what you want to do with it?`;
    } else if (intent.includes('exam')) {
      clarificationMessage = `I think you're asking about exams. Could you provide more details about which exam you're referring to?`;
    } else if (intent.includes('generate')) {
      clarificationMessage = `I think you want me to generate something for you. Could you be more specific about what you'd like me to create?`;
    } else {
      clarificationMessage = `I'm not quite sure what you're asking for. Could you rephrase your request?`;
    }
    
    return {
      message: clarificationMessage,
      success: true,
      lowConfidence: true,
      detectedIntent: intent
    };
  }

  async addExamToTopics(examId, topicIds) {
    try {
      // Create relationships in topic_exams
      const relationships = topicIds.map(topicId => ({
        topic_id: topicId,
        exam_id: examId
      }));

      const { error: relationError } = await this.supabase
        .from('topic_exams')
        .insert(relationships);

      if (relationError) throw relationError;

      return { success: true };
    } catch (error) {
      console.error('Error adding exam to topics:', error);
      throw error;
    }
  }

  async removeExamFromTopics(examId, topicIds) {
    try {
      const { error: deleteError } = await this.supabase
        .from('topic_exams')
        .delete()
        .eq('exam_id', examId)
        .in('topic_id', topicIds);

      if (deleteError) throw deleteError;

      return { success: true };
    } catch (error) {
      console.error('Error removing exam from topics:', error);
      throw error;
    }
  }

  async getTopicsForExam(examId) {
    try {
      const { data: topicExams, error: topicExamsError } = await this.supabase
        .from('topic_exams')
        .select(`
          topic:topic_id (
            id,
            title,
            course:courses!inner (
              id,
              title
            )
          )
        `)
        .eq('exam_id', examId);

      if (topicExamsError) throw topicExamsError;

      return topicExams.map(te => te.topic);
    } catch (error) {
      console.error('Error getting topics for exam:', error);
      throw error;
    }
  }

  async getExamsForTopic(topicId) {
    try {
      const { data: topicExams, error: topicExamsError } = await this.supabase
        .from('topic_exams')
        .select(`
          exam:exam_id (
            id,
            title,
            date,
            created_at
          )
        `)
        .eq('topic_id', topicId);

      if (topicExamsError) throw topicExamsError;

      return topicExams.map(te => te.exam);
    } catch (error) {
      console.error('Error getting exams for topic:', error);
      throw error;
    }
  }

  async deleteExam(examId) {
    try {
      // First remove all relationships from topic_exams
      const { error: deleteRelationsError } = await this.supabase
        .from('topic_exams')
        .delete()
        .eq('exam_id', examId);

      if (deleteRelationsError) throw deleteRelationsError;

      // Then delete the exam
      const { error: deleteExamError } = await this.supabase
        .from('exams')
        .delete()
        .eq('id', examId);

      if (deleteExamError) throw deleteExamError;

      return { success: true };
    } catch (error) {
      console.error('Error deleting exam:', error);
      throw error;
    }
  }

  async getExamsWithTopics() {
    try {
      // Get all exams
      const { data: exams, error: examsError } = await this.supabase
        .from('exams')
        .select('id, title, date, created_at');

      if (examsError) throw examsError;

      // For each exam, get its topics through topic_exams
      const examsWithTopics = await Promise.all(exams.map(async exam => {
        const topics = await this.getTopicsForExam(exam.id);
        return {
          ...exam,
          topics
        };
      }));

      return examsWithTopics;
    } catch (error) {
      console.error('Error getting exams with topics:', error);
      throw error;
    }
  }
}

// Create and export a singleton instance
const assistantService = new AssistantService();
export default assistantService;