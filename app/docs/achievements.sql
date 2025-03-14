-- Sample Achievement records for each type
INSERT INTO achievements (id, name, description, category, icon, criteria)
VALUES 
-- Study Consistency
(1, 
  '{
    "tier1": "Streak Starter",
    "tier2": "Streak Builder",
    "tier3": "Streak Master"
  }',
  '{
    "tier1": "Complete at least one pomodoro session for 3 consecutive days",
    "tier2": "Complete at least one pomodoro session for 7 consecutive days",
    "tier3": "Complete at least one pomodoro session for 14 consecutive days"
  }',
  'study_consistency',
  'FaFire',
  '{
    "type": "streak",
    "metric": "streak",
    "tiers": {
      "tier1": 3,
      "tier2": 7,
      "tier3": 14
    }
  }'
),

-- Pomodoro Beginner (count of sessions)
(2, 
  '{
    "tier1": "Pomodoro Beginner",
    "tier2": "Pomodoro Practitioner",
    "tier3": "Pomodoro Expert"
  }',
  '{
    "tier1": "Complete 10 pomodoro sessions",
    "tier2": "Complete 50 pomodoro sessions",
    "tier3": "Complete 200 pomodoro sessions"
  }',
  'pomodoro_timer',
  'FaClock',
  '{
    "type": "count",
    "metric": "pomodoro_sessions",
    "tiers": {
      "tier1": 10,
      "tier2": 50,
      "tier3": 200
    }
  }'
),

-- Time Manager (total minutes)
(3, 
  '{
    "tier1": "Time Novice",
    "tier2": "Time Manager",
    "tier3": "Time Master"
  }',
  '{
    "tier1": "Study for a total of 60 minutes using the pomodoro timer",
    "tier2": "Study for a total of 300 minutes using the pomodoro timer",
    "tier3": "Study for a total of 1000 minutes using the pomodoro timer"
  }',
  'pomodoro_timer',
  'FaHourglass',
  '{
    "type": "count",
    "metric": "pomodoro_minutes",
    "tiers": {
      "tier1": 60,
      "tier2": 300,
      "tier3": 1000
    }
  }'
),

-- Daily Focus (max sessions in one day)
(4, 
  '{
    "tier1": "Focus Beginner",
    "tier2": "Focus Builder",
    "tier3": "Focus Master"
  }',
  '{
    "tier1": "Complete 5 pomodoro sessions in a single day",
    "tier2": "Complete 10 pomodoro sessions in a single day",
    "tier3": "Complete 20 pomodoro sessions in a single day"
  }',
  'pomodoro_timer',
  'FaBullseye',
  '{
    "type": "count",
    "metric": "daily_focus",
    "tiers": {
      "tier1": 5,
      "tier2": 10,
      "tier3": 20
    }
  }'
),

-- Memory Novice (flashcard usage)
(5, 
  '{
    "tier1": "Memory Novice",
    "tier2": "Memory Adept",
    "tier3": "Memory Expert"
  }',
  '{
    "tier1": "Review 50 flashcards",
    "tier2": "Review 200 flashcards",
    "tier3": "Review 1000 flashcards"
  }',
  'flashcard_mastery',
  'FaBrain',
  '{
    "type": "count",
    "metric": "flashcard_usage",
    "tiers": {
      "tier1": 50,
      "tier2": 200,
      "tier3": 1000
    }
  }'
),

-- Knowledge Seeker (total flashcards)
(6, 
  '{
    "tier1": "Knowledge Seeker",
    "tier2": "Knowledge Collector",
    "tier3": "Knowledge Master"
  }',
  '{
    "tier1": "Create 10 flashcards total",
    "tier2": "Create 50 flashcards total",
    "tier3": "Create 200 flashcards total"
  }',
  'flashcard_mastery',
  'FaGraduationCap',
  '{
    "type": "count",
    "metric": "total_flashcards",
    "tiers": {
      "tier1": 10,
      "tier2": 50,
      "tier3": 200
    }
  }'
),

-- Social Learner (friends count)
(7, 
  '{
    "tier1": "Social Starter",
    "tier2": "Social Networker",
    "tier3": "Social Butterfly"
  }',
  '{
    "tier1": "Add 1 friend to your study network",
    "tier2": "Build a network of 5 study friends",
    "tier3": "Connect with 15 study friends"
  }',
  'social_learning',
  'FaUsers',
  '{
    "type": "count",
    "metric": "friends",
    "tiers": {
      "tier1": 1,
      "tier2": 5,
      "tier3": 15
    }
  }'
),

-- Knowledge Sharer (shared lessons)
(8, 
  '{
    "tier1": "Knowledge Sharer",
    "tier2": "Knowledge Broadcaster",
    "tier3": "Knowledge Influencer"
  }',
  '{
    "tier1": "Share 1 lesson with friends",
    "tier2": "Share 5 lessons with friends",
    "tier3": "Share 20 lessons with friends"
  }',
  'social_learning',
  'FaShare',
  '{
    "type": "count",
    "metric": "shared_lessons",
    "tiers": {
      "tier1": 1,
      "tier2": 5,
      "tier3": 20
    }
  }'
),

-- First Steps (XP)
(9, 
  '{
    "tier1": "First Steps",
    "tier2": "Journey Continues",
    "tier3": "Learning Path"
  }',
  '{
    "tier1": "Earn your first 100 XP",
    "tier2": "Reach 500 XP in your learning journey",
    "tier3": "Achieve 2000 XP through your studies"
  }',
  'milestones',
  'FaBolt',
  '{
    "type": "count",
    "metric": "xp",
    "tiers": {
      "tier1": 100,
      "tier2": 500,
      "tier3": 2000
    }
  }'
),

-- Subject Explorer (unique subjects)
(10, 
  '{
    "tier1": "Subject Explorer",
    "tier2": "Subject Adventurer",
    "tier3": "Subject Master"
  }',
  '{
    "tier1": "Study 3 different subjects",
    "tier2": "Study 7 different subjects",
    "tier3": "Study 15 different subjects"
  }',
  'milestones',
  'FaBook',
  '{
    "type": "count",
    "metric": "unique_subjects",
    "tiers": {
      "tier1": 3,
      "tier2": 7,
      "tier3": 15
    }
  }'
); 