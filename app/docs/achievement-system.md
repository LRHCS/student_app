# Achievement Tracking System Documentation

## Overview

The achievement tracking system monitors and rewards users for various activities in the application. Achievements have multiple tiers (tier1, tier2, tier3) to represent progression, with each tier having increasing requirements.

## Achievement Data Structure

Each achievement in the database has the following structure:

```json
{
  "id": 1,
  "name": {
    "tier1": "Achievement Name - Tier 1",
    "tier2": "Achievement Name - Tier 2",
    "tier3": "Achievement Name - Tier 3"
  },
  "description": {
    "tier1": "Description for tier 1",
    "tier2": "Description for tier 2",
    "tier3": "Description for tier 3"
  },
  "category": "category_name",
  "icon": "IconName",
  "criteria": {
    "type": "count|streak|period|cumulative",
    "metric": "metric_name",
    "tiers": {
      "tier1": 5,
      "tier2": 25,
      "tier3": 100
    }
  }
}
```

## Achievement Categories

1. **study_consistency**: Rewards consistent study habits
2. **pomodoro_timer**: Rewards effective use of the Pomodoro technique
3. **flashcard_mastery**: Rewards creation and usage of flashcards
4. **social_learning**: Rewards social learning and sharing
5. **milestones**: General progression milestones

## Achievement Types

1. **Streak Starter**: 
   - Tracks consecutive days of completing at least one pomodoro session
   - Uses `profiles.pomodoro_sessions` data to calculate streaks
   - Tiers: 3, 7, and 14 days

2. **Pomodoro Beginner**: 
   - Tracks total number of pomodoro sessions completed
   - Calculates sum of `count` across all dates in `profiles.pomodoro_sessions`
   - Tiers: 10, 50, and 200 sessions

3. **Time Manager**: 
   - Tracks total time spent in pomodoro sessions
   - Calculates sum of `minutes` across all dates in `profiles.pomodoro_sessions`
   - Tiers: 60, 300, and 1000 minutes

4. **Daily Focus**: 
   - Tracks maximum number of pomodoro sessions in a single day
   - Finds the highest `count` value across all dates in `profiles.pomodoro_sessions`
   - Tiers: 5, 10, and 20 sessions

5. **Memory Novice**: 
   - Tracks usage of flashcards
   - Uses `profiles.flashcard_usage` counter
   - Tiers: 50, 200, and 1000 flashcard reviews

6. **Knowledge Seeker**: 
   - Tracks total number of flashcards created
   - Counts the total flashcards in `exams.flashcards` for the user
   - Tiers: 10, 50, and 200 flashcards

7. **Social Learner**: 
   - Tracks number of friends
   - Counts elements in `profiles.friends` array
   - Tiers: 1, 5, and 15 friends

8. **Knowledge Sharer**: 
   - Tracks lessons shared with others
   - Counts lessons with non-null `shared_list` values
   - Tiers: 1, 5, and 20 shared lessons

9. **First Steps**: 
   - Tracks XP progression
   - Uses the `profiles.xp` value
   - Tiers: 100, 500, and 2000 XP

10. **Subject Explorer**: 
    - Tracks unique subjects/courses studied
    - Counts unique `title` values in the user's lessons
    - Tiers: 3, 7, and 15 unique subjects

## Pomodoro Sessions Data Structure

The `pomodoro_sessions` field in the profiles table uses this JSON structure:

```json
{
  "2025-03-11": {
    "count": 4,
    "minutes": 4,
    "periods": [
      {
        "time": "2025-03-11T19:31:31.924Z",
        "minutes": 1,
        "completed": true,
        "completedWithoutPause": true
      },
      {
        "time": "2025-03-11T19:32:41.394Z",
        "minutes": 1,
        "completed": true,
        "completedWithoutPause": true
      }
    ]
  }
}
```

## Achievement Tracking Process

1. `refreshAchievements()` is called to update all achievements either:
   - When the user logs in (automatic background sync)
   - When the user manually refreshes achievements
   - After completing certain activities (pomodoro session, flashcard use, etc.)

2. Each achievement type has a dedicated tracking function:
   - `trackDailyStudyStreak(userId)`
   - `trackPomodoroSessions(userId)`
   - `trackPomodoroMinutes(userId)`
   - `trackDailyFocus(userId)`
   - `trackFlashcardUsage(userId)`
   - `trackTotalFlashcards(userId)`
   - `trackFriends(userId)`
   - `trackSharedLessons(userId)`
   - `trackXP(userId)`
   - `trackUniqueSubjects(userId)`

3. The `trackAchievementProgress(achievementId, currentValue)` function:
   - Determines which tier the user has reached based on the current value
   - Updates the user's achievement data in the `profiles.achievement` array
   - Records completion date and progress percentage

## Implementation in UI

Achievement progress is displayed in two places:
1. **User profile page**: Shows condensed view of achievements with tier navigation
2. **Achievements page**: Shows detailed view with filtering options 