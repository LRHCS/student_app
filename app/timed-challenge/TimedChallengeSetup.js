"use client";

import { useState } from "react";
import { MdTimer, MdQuiz, MdSettings, MdPlayArrow } from "react-icons/md";
import { FaRegLightbulb } from "react-icons/fa";

export default function TimedChallengeSetup({ flashcards, onStart, initialSettings }) {
  const [settings, setSettings] = useState(initialSettings);
  
  // Duration options in seconds
  const durationOptions = [
    { value: 30, label: "30 seconds" },
    { value: 60, label: "1 minute" },
    { value: 120, label: "2 minutes" },
    { value: 300, label: "5 minutes" },
    { value: 600, label: "10 minutes" },
  ];
  
  // Question count options
  const cardCountOptions = [
    { value: 5, label: "5 cards" },
    { value: 10, label: "10 cards" },
    { value: 15, label: "15 cards" },
    { value: 20, label: "20 cards" },
    { value: 25, label: "25 cards" },
    { value: -1, label: "All cards" }, // -1 means all available cards
  ];
  
  // Question type options
  const questionTypeOptions = [
    { value: "multiple-choice", label: "Multiple Choice" },
    { value: "fill-in-blank", label: "Fill in the Blank" },
  ];
  
  const handleQuestionTypeChange = (type) => {
    // Toggle the question type in the array
    const currentTypes = [...settings.questionTypes];
    
    if (currentTypes.includes(type)) {
      // Remove if already selected (but don't allow removing the last type)
      if (currentTypes.length > 1) {
        setSettings({
          ...settings,
          questionTypes: currentTypes.filter(t => t !== type)
        });
      }
    } else {
      // Add if not selected
      setSettings({
        ...settings,
        questionTypes: [...currentTypes, type]
      });
    }
  };
  
  const handleStartGame = () => {
    // Calculate actual card count (if -1, use all available cards)
    const actualCardCount = settings.cardCount === -1 
      ? flashcards.length 
      : Math.min(settings.cardCount, flashcards.length);
    
    // Start the game with current settings
    onStart({
      ...settings,
      cardCount: actualCardCount
    });
  };
  
  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h2 className="text-xl font-semibold mb-6 text-center">Challenge Setup</h2>
      
      <div className="space-y-6">
        {/* Time Duration */}
        <div>
          <label className="flex items-center text-lg font-medium mb-2 text-gray-700">
            <MdTimer className="mr-2 text-blue-600" size={22} />
            Time Limit
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
            {durationOptions.map(option => (
              <button
                key={option.value}
                className={`py-2 px-3 rounded-md transition-colors ${
                  settings.duration === option.value
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 hover:bg-gray-200 text-gray-800"
                }`}
                onClick={() => setSettings({ ...settings, duration: option.value })}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        
        {/* Number of Cards */}
        <div>
          <label className="flex items-center text-lg font-medium mb-2 text-gray-700">
            <MdQuiz className="mr-2 text-blue-600" size={22} />
            Number of Cards
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
            {cardCountOptions.map(option => (
              <button
                key={option.value}
                className={`py-2 px-3 rounded-md transition-colors ${
                  settings.cardCount === option.value
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 hover:bg-gray-200 text-gray-800"
                }`}
                onClick={() => setSettings({ ...settings, cardCount: option.value })}
              >
                {option.label}
              </button>
            ))}
          </div>
          <p className="text-sm text-gray-500 mt-1">
            {flashcards.length} cards available
          </p>
        </div>
        
        {/* Question Types */}
        <div>
          <label className="flex items-center text-lg font-medium mb-2 text-gray-700">
            <FaRegLightbulb className="mr-2 text-blue-600" size={20} />
            Question Types
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {questionTypeOptions.map(option => (
              <button
                key={option.value}
                className={`py-2 px-3 rounded-md transition-colors flex items-center justify-center ${
                  settings.questionTypes.includes(option.value)
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 hover:bg-gray-200 text-gray-800"
                }`}
                onClick={() => handleQuestionTypeChange(option.value)}
              >
                <span className="mr-2">
                  {settings.questionTypes.includes(option.value) ? "✓" : ""}
                </span>
                {option.label}
              </button>
            ))}
          </div>
          <p className="text-sm text-gray-500 mt-1">
            Select at least one question type
          </p>
        </div>
        
        {/* Game Tips */}
        <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
          <h3 className="font-medium text-blue-800 mb-2 flex items-center">
            <MdSettings className="mr-2" />
            Challenge Tips
          </h3>
          <ul className="text-sm text-blue-700 space-y-1 list-disc pl-5">
            <li>Answer as many questions as you can within the time limit</li>
            <li>You can skip questions if you're not sure</li>
            <li>Your final score is based on accuracy and speed</li>
            <li>Multiple choice questions offer 4 possible answers</li>
            <li>Fill in the blank questions require typing the exact answer</li>
          </ul>
        </div>
        
        {/* Start Button */}
        <button
          className="w-full py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium flex items-center justify-center transition-colors"
          onClick={handleStartGame}
          disabled={settings.questionTypes.length === 0}
        >
          <MdPlayArrow size={24} className="mr-2" />
          Start Challenge
        </button>
      </div>
    </div>
  );
} 