"use client";

import { useState } from "react";
import { FiChevronDown } from "react-icons/fi";
import { FaChartLine, FaBolt } from "react-icons/fa";

export default function XPActivity({ xpHistory = [] }) {
    const [isActivityExpanded, setIsActivityExpanded] = useState(false);

    return (
        <div className="border-t border-gray-100 pt-4 mt-4">
            <button 
                onClick={() => setIsActivityExpanded(!isActivityExpanded)}
                className="w-full flex justify-between items-center text-lg font-semibold mb-3 hover:text-blue-600 transition-colors duration-200 focus:outline-none"
                aria-expanded={isActivityExpanded}
                aria-controls="activity-panel"
            >
                <div className="flex items-center">
                    <FaChartLine className="mr-2 text-blue-500" />
                    <span>Recent Activity</span>
                </div>
                <div className={`transform transition-transform duration-300 ${isActivityExpanded ? 'rotate-180' : 'rotate-0'}`}>
                    <FiChevronDown />
                </div>
            </button>
            
            <div 
                id="activity-panel"
                className={`overflow-hidden transition-all duration-300 ease-in-out ${
                    isActivityExpanded ? 'max-h-[1000px] opacity-100' : 'max-h-0 opacity-0'
                }`}
                aria-hidden={!isActivityExpanded}
            >
                {xpHistory.length === 0 ? (
                    <div className="text-center py-6 text-gray-500">
                        No XP activity to display yet. Complete tasks to earn XP!
                    </div>
                ) : (
                    <div className="space-y-3">
                        {xpHistory.slice(0, 10).map((entry, index) => {
                            // Safety check for valid entry structure
                            if (!entry || !entry.timestamp) {
                                return (
                                    <div key={index} className="text-center py-2 text-gray-500">
                                        Invalid entry data
                                    </div>
                                );
                            }
                            
                            const date = new Date(entry.timestamp);
                            return (
                                <div key={index} className="flex items-center justify-between p-3 border border-gray-100 rounded-lg hover:bg-gray-50 transition">
                                    <div className="flex items-center space-x-3">
                                        <div className="bg-blue-100 text-blue-600 h-10 w-10 rounded-full flex items-center justify-center">
                                            <FaBolt />
                                        </div>
                                        <div>
                                            <div className="font-medium">{entry.description || 'Activity'}</div>
                                            <div className="text-sm text-gray-500">
                                                {date.toLocaleDateString()} at {date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="text-green-600 font-bold">+{entry.amount || 0} XP</div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
} 