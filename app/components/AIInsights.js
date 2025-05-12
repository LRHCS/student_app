"use client";

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  FiBrain, 
  FiTrendingUp, 
  FiActivity, 
  FiAward, 
  FiBarChart2, 
  FiTarget 
} from 'react-icons/fi';
import { useUser } from '../contexts/UserContext';
import { fetchUserActivities, analyzeUserPerformance } from '../utils/userActivityTracker';

const InsightCard = ({ title, description, icon, action, actionLabel }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="p-4 bg-white rounded-xl shadow-sm border border-gray-100"
    >
      <div className="flex items-start">
        <div className="p-2 rounded-full bg-blue-50 mr-4 text-blue-500">
          {icon}
        </div>
        <div className="flex-1">
          <h3 className="font-semibold text-gray-800">{title}</h3>
          <p className="text-sm text-gray-600 mt-1">{description}</p>
          {action && (
            <button 
              onClick={action}
              className="mt-3 text-sm text-blue-600 font-medium hover:text-blue-800 transition"
            >
              {actionLabel || "Learn more"}
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
};

const AIInsights = () => {
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [insights, setInsights] = useState([]);
  const [userData, setUserData] = useState(null);

  useEffect(() => {
    if (user?.id) {
      fetchUserInsights();
    }
  }, [user]);

  const fetchUserInsights = async () => {
    setLoading(true);
    try {
      // Fetch user profile and activity data
      const profile = await fetchUserActivities(user.id);
      if (!profile) {
        setLoading(false);
        return;
      }
      
      setUserData(profile);
      
      // Analyze user performance data
      const analysis = analyzeUserPerformance(profile);
      
      // Generate insights based on the analysis
      const generatedInsights = generateInsights(analysis, profile);
      setInsights(generatedInsights);
    } catch (error) {
      console.error('Error fetching user insights:', error);
    } finally {
      setLoading(false);
    }
  };
  
  const generateInsights = (analysis, profile) => {
    const generatedInsights = [];
    
    // Example insights based on user data
    // In a real implementation, these would use the analysis data
    
    // Study consistency insight
    if (analysis.strengths.includes('consistent_study_habits')) {
      generatedInsights.push({
        title: "Consistent Study Habits",
        description: "You've been studying regularly. Great job maintaining consistency!",
        icon: <FiActivity />,
      });
    } else if (analysis.weaknesses.includes('inconsistent_study_habits')) {
      generatedInsights.push({
        title: "Improve Study Consistency",
        description: "Try to study more regularly to improve retention and build better habits.",
        icon: <FiActivity />,
        action: () => console.log("Navigate to schedule view"),
        actionLabel: "View schedule suggestions"
      });
    }
    
    // Content creation insight
    const userHasContent = profile.daily_activity && Object.keys(profile.daily_activity).length > 0;
    if (userHasContent) {
      generatedInsights.push({
        title: "Optimal Study Time",
        description: "Based on your activity patterns, you seem to focus best in the evening. Consider scheduling important study sessions then.",
        icon: <FiBarChart2 />,
      });
    }
    
    // Add personalized improvement suggestion
    generatedInsights.push({
      title: "Learning Strategy Suggestion",
      description: "Try the 'spaced repetition' technique with your flashcards to improve long-term retention.",
      icon: <FiBrain />,
      action: () => console.log("Navigate to flashcards"),
      actionLabel: "Try with flashcards"
    });
    
    // Achievement recognition
    const dailyActivity = profile.daily_activity || {};
    const hasMultipleDaysOfActivity = Object.keys(dailyActivity).length >= 3;
    
    if (hasMultipleDaysOfActivity) {
      generatedInsights.push({
        title: "Study Streak Building",
        description: "You're building momentum! Continue your learning streak for even better results.",
        icon: <FiTrendingUp />,
      });
    }
    
    // Add personalized goal suggestion
    generatedInsights.push({
      title: "Recommended Goal",
      description: "Based on your current activity, try aiming for 30 minutes of active recall practice daily.",
      icon: <FiTarget />,
      action: () => console.log("Set this goal"),
      actionLabel: "Set this goal"
    });
    
    return generatedInsights;
  };
  
  if (loading) {
    return (
      <div className="p-6 bg-white rounded-xl shadow-md">
        <div className="animate-pulse flex space-x-4">
          <div className="flex-1 space-y-4 py-1">
            <div className="h-4 bg-gray-300 rounded w-3/4"></div>
            <div className="space-y-2">
              <div className="h-4 bg-gray-300 rounded"></div>
              <div className="h-4 bg-gray-300 rounded w-5/6"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 bg-white rounded-xl shadow-md">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">
          AI Learning Insights
        </h2>
        <button
          onClick={fetchUserInsights}
          className="text-sm text-blue-600 hover:text-blue-800 transition"
        >
          Refresh
        </button>
      </div>
      
      <div className="space-y-4">
        {insights.length > 0 ? (
          insights.map((insight, index) => (
            <InsightCard
              key={index}
              title={insight.title}
              description={insight.description}
              icon={insight.icon}
              action={insight.action}
              actionLabel={insight.actionLabel}
            />
          ))
        ) : (
          <div className="text-gray-500 text-center py-6">
            <FiAward className="mx-auto text-3xl mb-2" />
            <p>Keep learning to get personalized insights!</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default AIInsights; 